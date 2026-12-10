import mongoose from "mongoose";

const connectDB = async () => {
    if (!process.env.MONGODB_URI) {
        console.error("DB ERROR: MONGODB_URI is not set");
        return;
    }

    try {
        const conn = await mongoose.connect(process.env.MONGODB_URI, {
            serverSelectionTimeoutMS: 10000,
        });
        console.log("MongoDB connected:", conn.connection.host);
    } catch (error) {
        console.error("DB ERROR:", error.message);
    }
};

export default connectDB;
