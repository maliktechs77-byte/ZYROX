require("dotenv").config();

const express = require("express");
const cors = require("cors");
const multer = require("multer");
const fs = require("fs");
const pdfParse = require("pdf-parse");
const axios = require("axios");
const path = require("path");

const app = express();

// =========================
// SYSTEM PROMPT
// =========================

const systemPrompt = `
You are ZYROX AI, an advanced assistant like ChatGPT.

Rules:
- Give smart, structured answers
- Be clear and helpful
- Use emojis only when needed
- Break answers into steps when needed
- Use markdown formatting
- Give professional responses
`;

// =========================
// FILE UPLOAD
// =========================

const upload = multer({
    dest: "uploads/",
});

// =========================
// MIDDLEWARE
// =========================

app.use(cors());
app.use(express.json());
app.use(express.static("public"));

// =========================
// MEMORY
// =========================

let conversations = {};
let aiMode = "normal";

// =========================
// HOME ROUTE
// =========================

app.get("/", (req, res) => {
    res.sendFile(path.join(__dirname, "public", "index.html"));
});

// =========================
// AI MODES
// =========================

function getModePrompt(mode) {

    switch (mode) {

        case "funny":
            return "You are a funny AI 😂";

        case "teacher":
            return "You are a teacher AI 🧠";

        case "pro":
            return "You are a professional AI 💼";

        case "coder":
            return "You are a coding expert 💻";

        default:
            return "You are a helpful AI assistant 🤖";
    }
}

// =========================
// MAIN CHAT ROUTE
// =========================

app.post("/chat", async (req, res) => {

    try {

        const message = req.body.message;

        if (!message) {
            return res.json({
                reply: "Please send a message."
            });
        }

        const userId = req.ip;

        // Create memory
        if (!conversations[userId]) {
            conversations[userId] = [];
        }

        // Special reply
        if (
            message.toLowerCase().includes("who are you")
        ) {
            return res.json({
                model: "ZYROX",
                reply:
                    "I am ZYROX AI — an advanced AI platform created by M. HAYYAN ZAHID, bringing innovation from Pakistan to the future of artificial intelligence 🌍🚀"
            });
        }

        // Save user message
        conversations[userId].push({
            role: "user",
            content: message
        });

        // Keep memory limit
        if (conversations[userId].length > 20) {
            conversations[userId].splice(0, 2);
        }

        // =========================
        // SMART MODEL ROUTER
        // =========================

        let useGemini = false;

        if (
            message.includes("code") ||
            message.includes("html") ||
            message.includes("css") ||
            message.includes("javascript") ||
            message.includes("node") ||
            message.includes("python") ||
            message.includes("react") ||
            message.length > 300
        ) {
            useGemini = true;
        }

        let aiReply = "";
        let modelUsed = "";

        // =========================
        // GEMINI AI
        // =========================

        if (useGemini) {

            modelUsed = "Gemini";

            const geminiResponse = await axios.post(
                `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${process.env.GEMINI_API_KEY}`,
                {
                    contents: [
                        {
                            parts: [
                                {
                                    text:
                                        `
${systemPrompt}

${getModePrompt(aiMode)}

Conversation:
${JSON.stringify(conversations[userId])}

User:
${message}
`
                                }
                            ]
                        }
                    ]
                }
            );

            aiReply =
                geminiResponse.data.candidates[0]
                    .content.parts[0].text;
        }

        // =========================
        // GROQ AI
        // =========================

        else {

            modelUsed = "Groq";

            const groqResponse = await axios.post(
                "https://api.groq.com/openai/v1/chat/completions",

                {
                    model: "llama-3.3-70b-versatile",

                    messages: [

                        {
                            role: "system",
                            content:
                                systemPrompt +
                                "\n\n" +
                                getModePrompt(aiMode)
                        },

                        ...conversations[userId]
                    ]
                },

                {
                    headers: {
                        Authorization:
                            `Bearer ${process.env.GROQ_API_KEY}`,

                        "Content-Type":
                            "application/json"
                    }
                }
            );

            aiReply =
                groqResponse.data
                    .choices[0]
                    .message.content;
        }

        // Save AI reply
        conversations[userId].push({
            role: "assistant",
            content: aiReply
        });

        // Send response
        return res.json({
            model: modelUsed,
            reply: aiReply
        });

    } catch (error) {

        console.log(
            "SERVER ERROR:",
            error.response?.data || error.message
        );

        return res.json({
            reply: "⚠ AI server error."
        });
    }
});

// =========================
// MODE ROUTE
// =========================

app.post("/mode", (req, res) => {

    aiMode = req.body.mode;

    res.json({
        success: true,
        mode: aiMode
    });
});

// =========================
// FILE UPLOAD ROUTE
// =========================

app.post(
    "/upload",
    upload.single("file"),

    async (req, res) => {

        try {

            const filePath = req.file.path;

            let extractedText = "";

            // PDF
            if (
                req.file.mimetype ===
                "application/pdf"
            ) {

                const dataBuffer =
                    fs.readFileSync(filePath);

                const pdfData =
                    await pdfParse(dataBuffer);

                extractedText = pdfData.text;
            }

            // TXT / CODE FILES
            else {

                extractedText =
                    fs.readFileSync(
                        filePath,
                        "utf8"
                    );
            }

            // Delete uploaded file
            fs.unlinkSync(filePath);

            res.json({
                text: extractedText
            });

        } catch (error) {

            console.log(error);

            res.status(500).send(
                "File upload failed"
            );
        }
    }
);

// =========================
// START SERVER
// =========================

const PORT = process.env.PORT || 3000;

app.listen(PORT, () => {

    console.log(`
===================================
🚀 ZYROX AI SERVER RUNNING
🌐 Port: ${PORT}
⚡ Gemini + Groq Enabled
===================================
`);
});