// DOM Elements
const channelInput = document.getElementById('channel-input');
const addChannelBtn = document.getElementById('add-channel-btn');
const channelsContainer = document.getElementById('channels-container');
const channelCount = document.getElementById('channel-count');
const fetchDataBtn = document.getElementById('fetch-data-btn');
const clearAllBtn = document.getElementById('clear-all-btn');
const resultsBody = document.getElementById('results-body');
const loadingElement = document.getElementById('loading');
const noDataElement = document.getElementById('no-data');
const copyBtn = document.getElementById('copy-btn');
const csvBtn = document.getElementById('csv-btn');
const excelBtn = document.getElementById('excel-btn');
const pdfBtn = document.getElementById('pdf-btn');

// State
let channels = [];

// Add channel to list
function addChannel() {
    const input = channelInput.value.trim();
    
    if (!input) {
        alert('Please enter a YouTube channel URL or username');
        return;
    }
    
    if (channels.length >= 10) {
        alert('You can add up to 10 channels only');
        return;
    }
    
    // Extract username or ID from URL if needed
    let channelIdentifier = input;
    if (input.includes('youtube.com/')) {
        const url = new URL(input);
        const pathParts = url.pathname.split('/');
        const userIndex = pathParts.findIndex(part => part === '@');
        
        if (userIndex !== -1 && userIndex < pathParts.length - 1) {
            channelIdentifier = pathParts[userIndex + 1];
        } else if (url.pathname.startsWith('/channel/')) {
            channelIdentifier = pathParts[2];
        }
    }
    
    // Check if already added
    if (channels.includes(channelIdentifier)) {
        alert('This channel is already added');
        return;
    }
    
    channels.push(channelIdentifier);
    renderChannels();
    channelInput.value = '';
    updateChannelCount();
}

// Remove channel from list
function removeChannel(index) {
    channels.splice(index, 1);
    renderChannels();
    updateChannelCount();
}

// Render channels list
function renderChannels() {
    channelsContainer.innerHTML = '';
    
    channels.forEach((channel, index) => {
        const channelTag = document.createElement('div');
        channelTag.className = 'channel-tag';
        channelTag.innerHTML = `
            <span>${channel}</span>
            <button class="remove-channel" onclick="removeChannel(${index})">
                <i class="fas fa-times"></i>
            </button>
        `;
        channelsContainer.appendChild(channelTag);
    });
}

// Update channel count display
function updateChannelCount() {
    channelCount.textContent = channels.length;
}

// Replace the existing fetchData function in script.js with this:
async function fetchData() {
    if (channels.length === 0) {
        alert('Please add at least one channel');
        return;
    }
    
    loadingElement.classList.remove('hidden');
    noDataElement.classList.add('hidden');
    resultsBody.innerHTML = '';
    
    try {
        const response = await fetch('/api/fetch-channel-data', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({ channels })
        });
        
        const data = await response.json();
        
        if (data.success) {
            renderResults(data.data);
            if (data.errors && data.errors.length > 0) {
                alert('Some channels could not be fetched:\n' + data.errors.join('\n'));
            }
        } else {
            alert('Error fetching data: ' + data.message);
        }
    } catch (error) {
        console.error('Error:', error);
        alert('An error occurred while fetching data: ' + error.message);
    } finally {
        loadingElement.classList.add('hidden');
    }
}
// Render results in table
function renderResults(data) {
    resultsBody.innerHTML = '';
    
    if (data.length === 0) {
        noDataElement.classList.remove('hidden');
        return;
    }
    
    noDataElement.classList.add('hidden');
    
    data.forEach(channel => {
        const row = document.createElement('tr');
        
        // Format numbers with commas
        const formatNumber = (num) => {
            return num ? num.toLocaleString() : 'N/A';
        };
        
        // Format date
        const formatDate = (dateString) => {
            if (!dateString) return 'N/A';
            const date = new Date(dateString);
            return date.toLocaleDateString();
        };
        
        // Calculate average views
        const avgViews = channel.totalViews && channel.totalVideos ? 
            Math.round(channel.totalViews / channel.totalVideos) : 'N/A';
        
        row.innerHTML = `
            <td>
                <div class="channel-info">
                    <img src="${channel.thumbnail || 'https://placehold.co/40'}" alt="${channel.title}" class="channel-thumb">
                    <div>
                        <div class="channel-name">${channel.title || channel.username}</div>
                        <div class="channel-id">@${channel.username}</div>
                    </div>
                </div>
            </td>
            <td>${formatNumber(channel.subscriberCount)}</td>
            <td>${formatNumber(channel.totalVideos)}</td>
            <td>${formatNumber(channel.totalViews)}</td>
            <td>${formatNumber(avgViews)}</td>
            <td>${formatDate(channel.joinedDate)}</td>
            <td>${channel.country || 'N/A'}</td>
        `;
        
        resultsBody.appendChild(row);
    });
}

// Export functions
function exportToCSV() {
    if (channels.length === 0) {
        alert('No data to export');
        return;
    }
    
    const rows = [];
    const headers = ['Channel', 'Subscribers', 'Total Videos', 'Total Views', 'Avg. Views/Video', 'Joined Date', 'Country'];
    rows.push(headers.join(','));
    
    const rowsData = Array.from(resultsBody.querySelectorAll('tr'));
    rowsData.forEach(row => {
        const cols = Array.from(row.querySelectorAll('td'));
        const rowData = cols.map(col => {
            // Extract text content and remove extra spaces
            return `"${col.textContent.trim().replace(/"/g, '""')}"`;
        });
        rows.push(rowData.join(','));
    });
    
    const csvContent = rows.join('\n');
    downloadFile(csvContent, 'youtube-metrix-data.csv', 'text/csv');
}

function exportToExcel() {
    if (channels.length === 0) {
        alert('No data to export');
        return;
    }
    
    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.table_to_sheet(document.getElementById('results-table'));
    XLSX.utils.book_append_sheet(wb, ws, 'YouTube Data');
    XLSX.writeFile(wb, 'youtube-metrix-data.xlsx');
}

function exportToPDF() {
    if (channels.length === 0) {
        alert('No data to export');
        return;
    }
    
    const { jsPDF } = window.jspdf;
    const doc = new jsPDF();
    
    doc.text('YouTube Metrix - Channel Analytics', 14, 20);
    doc.autoTable({
        html: '#results-table',
        startY: 30,
        styles: {
            fontSize: 8
        },
        headStyles: {
            fillColor: [255, 0, 0]
        }
    });
    
    doc.save('youtube-metrix-data.pdf');
}

function copyToClipboard() {
    if (channels.length === 0) {
        alert('No data to copy');
        return;
    }
    
    const table = document.getElementById('results-table');
    let text = '';
    
    // Add headers
    const headers = Array.from(table.querySelectorAll('thead th')).map(th => th.textContent);
    text += headers.join('\t') + '\n';
    
    // Add rows
    const rows = Array.from(table.querySelectorAll('tbody tr'));
    rows.forEach(row => {
        const cols = Array.from(row.querySelectorAll('td'));
        const rowData = cols.map(col => col.textContent.trim());
        text += rowData.join('\t') + '\n';
    });
    
    navigator.clipboard.writeText(text).then(() => {
        alert('Data copied to clipboard!');
    }).catch(err => {
        console.error('Failed to copy: ', err);
        alert('Failed to copy data to clipboard');
    });
}

// Download file helper
function downloadFile(content, filename, contentType) {
    const blob = new Blob([content], { type: contentType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => {
        document.body.removeChild(a);
        window.URL.revokeObjectURL(url);
    }, 0);
}

// Clear all channels
function clearAll() {
    channels = [];
    renderChannels();
    updateChannelCount();
    resultsBody.innerHTML = '';
    noDataElement.classList.remove('hidden');
}

// Event Listeners
addChannelBtn.addEventListener('click', addChannel);
channelInput.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') addChannel();
});
fetchDataBtn.addEventListener('click', fetchData);
clearAllBtn.addEventListener('click', clearAll);
copyBtn.addEventListener('click', copyToClipboard);
csvBtn.addEventListener('click', exportToCSV);
excelBtn.addEventListener('click', exportToExcel);
pdfBtn.addEventListener('click', exportToPDF);

// Initialize
updateChannelCount();