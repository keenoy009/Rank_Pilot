import Analysis from "../models/Analysis.js";
import User from "../models/User.js";
import { analyzeSeoData } from "../services/geminiService.js";
import { scrapeUrl } from "../services/scraperService.js";

const FREE_DAILY_LIMIT = Number(process.env.FREE_DAILY_LIMIT) || 5;

const isToday = (date) => date && new Date(date).toDateString() === new Date().toDateString();

const markFailed = async (analysis, reason) => {
    console.error(`Analysis ${analysis._id} failed:`, reason);
    analysis.status = "failed";
    analysis.error = String(reason || "Unknown error").substring(0, 500);
    await analysis.save().catch((e) => console.error("Failed to save failed status:", e.message));
};

// Scrape + AI analysis, run in the background after the HTTP response
const runAnalysis = async (analysis, userId) => {
    try {
        // Step 1: Scrape the URL with Browserbase
        const scrapeResult = await scrapeUrl(analysis.url);
        if (!scrapeResult?.success) return markFailed(analysis, scrapeResult?.error || "Could not load the page");

        // Step 2: Analyze with Gemini AI
        const aiResult = await analyzeSeoData(scrapeResult.data);
        if (!aiResult.success) return markFailed(analysis, aiResult.error || "AI analysis failed");

        // Step 3: Save results
        analysis.overallScore = Math.min(100, Math.max(0, aiResult.data.overallScore || 0));
        analysis.categories = aiResult.data.categories || {};
        analysis.metaData = scrapeResult.data.metaData || {};
        analysis.headings = scrapeResult.data.headings || {};
        analysis.links = scrapeResult.data.links || {};
        analysis.images = scrapeResult.data.images || {};
        analysis.keywords = aiResult.data.keywords || [];
        analysis.issues = (aiResult.data.issues || [])
            .map((i) => ({ ...i, severity: String(i.severity || "").toLowerCase() }))
            .filter((i) => ["critical", "warning", "info"].includes(i.severity) && i.message);
        analysis.loadTime = scrapeResult.data.loadTime || 0;
        analysis.pageSize = scrapeResult.data.pageSize || 0;
        analysis.wordCount = scrapeResult.data.wordCount || 0;
        analysis.status = "completed";
        await analysis.save();

        // Count successful scans towards today's quota
        const user = await User.findById(userId);
        if (user) {
            user.analysisCount = isToday(user.lastAnalysisDate) ? user.analysisCount + 1 : 1;
            user.lastAnalysisDate = new Date();
            await user.save();
        }
    } catch (error) {
        await markFailed(analysis, error.message);
    }
};

// Analyze a URL
export const analyzeUrl = async (req, res) => {
    try {
        const { url } = req.body;

        if (!url || typeof url !== "string")
            return res.status(400).json({ success: false, message: "URL is required" });

        // Validate URL format
        let validUrl;
        try {
            const trimmed = url.trim();
            validUrl = new URL(/^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`);
            if (!validUrl.hostname.includes(".")) throw new Error("Invalid host");
        } catch {
            return res.status(400).json({ success: false, message: "Invalid URL format" });
        }

        // Enforce free plan daily limit
        const user = await User.findById(req.userId);
        if (!user) return res.status(404).json({ success: false, message: "User not found" });

        const usedToday = isToday(user.lastAnalysisDate) ? user.analysisCount : 0;
        if (user.plan === "free" && usedToday >= FREE_DAILY_LIMIT) {
            return res.status(429).json({
                success: false,
                message: `Daily limit reached. Free plan allows ${FREE_DAILY_LIMIT} scans per day.`,
            });
        }

        // Create analysis record with processing status
        const analysis = await Analysis.create({
            userId: req.userId,
            url: validUrl.href,
            status: "processing",
        });

        // Send immediate response with analysis ID, then work in the background
        res.json({ success: true, message: "Analysis started", analysisId: analysis._id });

        runAnalysis(analysis, req.userId);
    } catch (error) {
        console.error("Analyze URL error:", error.message);
        if (!res.headersSent) res.status(500).json({ success: false, message: "Server error" });
    }
};

// Get analysis by ID
export const getAnalysis = async (req, res) => {
    try {
        const analysis = await Analysis.findOne({ _id: req.params.id, userId: req.userId });

        if (!analysis)
            return res.status(404).json({ success: false, message: "Analysis not found" });

        res.json({ success: true, analysis });
    } catch (error) {
        console.error("Get analysis error:", error.message);
        res.status(500).json({ success: false, message: "Server error" });
    }
};

// Get all analyses for user
export const getAnalyses = async (req, res) => {
    try {
        const page = Math.max(parseInt(req.query.page) || 1, 1);
        const limit = Math.min(Math.max(parseInt(req.query.limit) || 10, 1), 50);
        const skip = (page - 1) * limit;

        const [analyses, total] = await Promise.all([
            Analysis.find({ userId: req.userId })
                .sort({ createdAt: -1 })
                .skip(skip)
                .limit(limit)
                .select("-issues -keywords"),
            Analysis.countDocuments({ userId: req.userId }),
        ]);

        res.json({
            success: true,
            analyses,
            pagination: { page, limit, total, pages: Math.ceil(total / limit) },
        });
    } catch (error) {
        console.error("Get analyses error:", error.message);
        res.status(500).json({ success: false, message: "Server error" });
    }
};

// Delete analysis (only the owner's)
export const deleteAnalysis = async (req, res) => {
    try {
        const analysis = await Analysis.findOneAndDelete({ _id: req.params.id, userId: req.userId });

        if (!analysis)
            return res.status(404).json({ success: false, message: "Analysis not found" });

        res.json({ success: true, message: "Analysis deleted" });
    } catch (error) {
        console.error("Delete analysis error:", error.message);
        res.status(500).json({ success: false, message: "Server error" });
    }
};
