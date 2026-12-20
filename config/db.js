// Connects the app to MongoDB (using MONGO_URI from .env, or a local database as fallback).
// Called once when the server starts in server.js.

const mongoose = require('mongoose');

async function connectDB() {
    const uri = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/AvantDB';
    try {
        await mongoose.connect(uri);
        console.log('✅ MongoDB Connected!');
    } catch (err) {
        console.log('❌ DB Error:', err.message);
    }
}

module.exports = connectDB;
