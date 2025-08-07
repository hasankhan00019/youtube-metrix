const axios = require('axios');

// Replace with your actual API key
const API_KEY = 'AIzaSyBsBKZZmU_zBo6zDOTSpzyEGUN0bhlLJsk';

async function testApiKey() {
    try {
        const response = await axios.get(
            `https://www.googleapis.com/youtube/v3/channels?part=snippet,statistics&forUsername=Google&key=${API_KEY}`
        );
        
        if (response.data.items && response.data.items.length > 0) {
            console.log('API Key is working!');
            console.log('Channel:', response.data.items[0].snippet.title);
            console.log('Subscribers:', response.data.items[0].statistics.subscriberCount);
        } else {
            console.log('No data returned. Check your API key.');
        }
    } catch (error) {
        console.error('API Key test failed:', error.response?.data?.error?.message || error.message);
    }
}

testApiKey();