// Handles user authentication: local signup, local login, serving the Google Client ID, and Google Sign-In.
// Reads and writes user records in MongoDB via the User model.

const { OAuth2Client } = require('google-auth-library');
const User = require('../models/User');

const googleClient = new OAuth2Client(process.env.GOOGLE_CLIENT_ID);

async function signup(req, res) {
    try {
        const { name, email, password } = req.body;
        if (!name || !email || !password) {
            return res.status(400).json({ success: false, message: "All fields required!" });
        }
        const existingUser = await User.findOne({ email });
        if (existingUser) {
            return res.status(400).json({ success: false, message: "Email already exists!" });
        }
        const newUser = new User({ name, email, password });
        await newUser.save();
        res.status(201).json({ success: true, message: "Account created! Now Log In.", name: newUser.name });
    } catch (error) {
        console.error(error);
        res.status(500).json({ success: false, message: "Server error during signup." });
    }
}

async function login(req, res) {
    try {
        const { email, password } = req.body;
        const user = await User.findOne({ email });
        if (!user) {
            return res.status(404).json({ success: false, message: "User not found. Please Sign Up." });
        }
        if (user.authProvider === 'google' && !user.password) {
            return res.status(400).json({ success: false, message: "This account uses Google Sign-In. Please continue with Google." });
        }
        if (user.password !== password) {
            return res.status(401).json({ success: false, message: "Incorrect Password!" });
        }
        res.status(200).json({ success: true, message: "Login successful! Welcome to AVANT.", name: user.name });
    } catch (error) {
        res.status(500).json({ success: false, message: "Server error during login." });
    }
}

// Frontend needs the Google Client ID from .env to initialize the Google Sign-In button.
function getGoogleClientId(req, res) {
    res.json({ clientId: process.env.GOOGLE_CLIENT_ID || null });
}

async function googleAuth(req, res) {
    try {
        const { credential } = req.body;
        if (!credential) {
            return res.status(400).json({ success: false, message: "Missing Google credential." });
        }

        const ticket = await googleClient.verifyIdToken({
            idToken: credential,
            audience: process.env.GOOGLE_CLIENT_ID
        });
        const payload = ticket.getPayload();

        const email = payload.email;
        const googleId = payload.sub;

        if (!email) {
            return res.status(400).json({ success: false, message: "Google account has no email." });
        }

        let user = await User.findOne({ $or: [{ googleId }, { email }] });

        if (!user) {
            let baseName = (payload.name || email.split('@')[0])
                .toLowerCase()
                .replace(/[^a-z0-9._]/g, '');
            if (!baseName) baseName = 'user' + Date.now();

            let candidateName = baseName;
            let suffix = 1;
            while (await User.findOne({ name: candidateName })) {
                candidateName = `${baseName}${suffix}`;
                suffix++;
            }

            user = new User({
                name: candidateName,
                email,
                googleId,
                authProvider: 'google'
            });
            await user.save();
            console.log('✅ New Google user created:', user.name);
        } else if (!user.googleId) {
            user.googleId = googleId;
            await user.save();
            console.log('🔗 Linked Google to existing account:', user.name);
        }

        res.status(200).json({
            success: true,
            message: `Welcome, ${user.name}!`,
            name: user.name
        });
    } catch (error) {
        console.error('❌ Google auth error:', error.message);
        res.status(401).json({ success: false, message: "Google authentication failed. Please try again." });
    }
}

module.exports = {
    signup,
    login,
    getGoogleClientId,
    googleAuth
};
