const express = require('express');
const axios = require('axios');
const cors = require('cors');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;

// YOUR YOUTUBE API KEY
const YOUTUBE_API_KEY = 'AIzaSyBsBKZZmU_zBo6zDOTSpzyEGUN0bhlLJsk'; // Your actual key

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname)));

// Serve the frontend
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'index.html'));
});

// Helper function to extract channel ID or username from input
function extractChannelIdentifier(input) {
    // Handle full URLs
    if (input.includes('youtube.com/')) {
        try {
            const url = new URL(input);
            const pathParts = url.pathname.split('/');
            
            // Handle @username format
            const userIndex = pathParts.findIndex(part => part === '@');
            if (userIndex !== -1 && userIndex < pathParts.length - 1) {
                return { type: 'username', value: pathParts[userIndex + 1] };
            }
            
            // Handle /channel/ID format
            if (url.pathname.startsWith('/channel/')) {
                return { type: 'id', value: pathParts[2] };
            }
            
            // Handle /user/username format
            if (url.pathname.startsWith('/user/')) {
                return { type: 'customUrl', value: pathParts[2] };
            }
        } catch (e) {
            // If URL parsing fails, treat as custom URL
        }
    }
    
    // Handle direct username (e.g., @Google)
    if (input.startsWith('@')) {
        return { type: 'username', value: input.substring(1) };
    }
    
    // Assume it's a custom URL or username
    return { type: 'customUrl', value: input };
}

// Function to get channel ID from username or custom URL
async function getChannelId(identifier) {
    try {
        // Try to get channel by username (@ format)
        if (identifier.type === 'username') {
            const response = await axios.get(
                `https://www.googleapis.com/youtube/v3/channels?forUsername=${identifier.value}&key=${YOUTUBE_API_KEY}`
            );
            
            if (response.data.items && response.data.items.length > 0) {
                return response.data.items[0].id;
            }
        }
        
        // Try to get channel by custom URL
        if (identifier.type === 'customUrl') {
            // For custom URLs, we need to search
            const searchResponse = await axios.get(
                `https://www.googleapis.com/youtube/v3/search?part=snippet&type=channel&q=${identifier.value}&key=${YOUTUBE_API_KEY}`
            );
            
            if (searchResponse.data.items && searchResponse.data.items.length > 0) {
                // Return the first matching channel
                return searchResponse.data.items[0].id.channelId || searchResponse.data.items[0].id;
            }
        }
        
        // If it's already an ID
        if (identifier.type === 'id') {
            return identifier.value;
        }
        
        // Fallback: treat as username
        const response = await axios.get(
            `https://www.googleapis.com/youtube/v3/channels?forUsername=${identifier.value}&key=${YOUTUBE_API_KEY}`
        );
        
        if (response.data.items && response.data.items.length > 0) {
            return response.data.items[0].id;
        }
        
        return null;
    } catch (error) {
        console.error('Error getting channel ID:', error.message);
        return null;
    }
}

// Function to get channel statistics
async function getChannelStats(channelId) {
    try {
        const response = await axios.get(
            `https://www.googleapis.com/youtube/v3/channels?part=snippet,statistics&id=${channelId}&key=${YOUTUBE_API_KEY}`
        );
        
        if (response.data.items && response.data.items.length > 0) {
            const channel = response.data.items[0];
            return {
                id: channel.id,
                title: channel.snippet.title,
                username: channel.snippet.customUrl ? channel.snippet.customUrl.replace('http://www.youtube.com/', '') : 'N/A',
                description: channel.snippet.description,
                thumbnail: channel.snippet.thumbnails.default.url,
                subscriberCount: parseInt(channel.statistics.subscriberCount) || 0,
                totalVideos: parseInt(channel.statistics.videoCount) || 0,
                totalViews: parseInt(channel.statistics.viewCount) || 0,
                joinedDate: channel.snippet.publishedAt,
                country: channel.snippet.country || 'N/A'
            };
        }
        
        return null;
    } catch (error) {
        console.error('Error getting channel stats:', error.message);
        return null;
    }
}

// API endpoint to fetch channel data
app.post('/api/fetch-channel-data', async (req, res) => {
    try {
        const { channels } = req.body;
        
        if (!channels || !Array.isArray(channels)) {
            return res.status(400).json({
                success: false,
                message: 'Invalid channels data'
            });
        }
        
        if (channels.length === 0) {
            return res.status(400).json({
                success: false,
                message: 'No channels provided'
            });
        }
        
        if (channels.length > 10) {
            return res.status(400).json({
                success: false,
                message: 'Maximum 10 channels allowed'
            });
        }
        
        // Validate API key
        if (!YOUTUBE_API_KEY || YOUTUBE_API_KEY === 'REPLACE_THIS_WITH_YOUR_ACTUAL_API_KEY') {
            return res.status(500).json({
                success: false,
                message: 'YouTube API key not configured. Please set your API key in server.js'
            });
        }
        
        const channelData = [];
        const errors = [];
        
        // Process each channel
        for (const channelInput of channels) {
            try {
                const identifier = extractChannelIdentifier(channelInput);
                const channelId = await getChannelId(identifier);
                
                if (!channelId) {
                    errors.push(`Could not find channel: ${channelInput}`);
                    continue;
                }
                
                const stats = await getChannelStats(channelId);
                if (stats) {
                    channelData.push(stats);
                } else {
                    errors.push(`Could not fetch data for channel: ${channelInput}`);
                }
            } catch (error) {
                console.error(`Error processing channel ${channelInput}:`, error.message);
                errors.push(`Error processing channel: ${channelInput}`);
            }
        }
        
        res.json({
            success: true,
            data: channelData,
            errors: errors.length > 0 ? errors : null
        });
    } catch (error) {
        console.error('Error fetching channel ', error);
        res.status(500).json({
            success: false,
            message: 'Internal server error: ' + error.message
        });
    }
});

// Start server
app.listen(PORT, () => {
    console.log(`YouTube Metrix server running on http://localhost:${PORT}`);
    console.log('API Key is configured');
});