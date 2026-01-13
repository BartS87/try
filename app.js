// Ghent Trash Reporter - Fast AI-powered trash reporting

// ============================================
// Configuration & Constants
// ============================================

const TRASH_TYPES = [
    { id: 'plastic_bag', label: 'Plastic Bag', icon: '🛍️' },
    { id: 'bottle', label: 'Bottle', icon: '🍾' },
    { id: 'can', label: 'Can', icon: '🥫' },
    { id: 'paper', label: 'Paper/Cardboard', icon: '📦' },
    { id: 'cigarette', label: 'Cigarette Butts', icon: '🚬' },
    { id: 'food_waste', label: 'Food Waste', icon: '🍕' },
    { id: 'dog_waste', label: 'Dog Waste', icon: '💩' },
    { id: 'furniture', label: 'Furniture', icon: '🪑' },
    { id: 'electronics', label: 'Electronics', icon: '📱' },
    { id: 'clothing', label: 'Clothing', icon: '👕' },
    { id: 'glass', label: 'Broken Glass', icon: '🔮' },
    { id: 'other', label: 'Other', icon: '🗑️' }
];

const GHENT_DISTRICTS = [
    'centrum', 'gentbrugge', 'ledeberg', 'sint-amandsberg', 'oostakker',
    'desteldonk', 'mendonk', 'sint-kruis-winkel', 'drongen', 'wondelgem',
    'mariakerke', 'afsnee', 'zwijnaarde', 'sint-denijs-westrem', 'nieuwpoort'
];

// Storage keys
const STORAGE_KEYS = {
    reports: 'ghent_trash_reports',
    userDistrict: 'ghent_user_district'
};

// ============================================
// State Management
// ============================================

const state = {
    currentPhoto: null,
    detectedType: null,
    selectedType: null,
    location: null,
    address: null,
    district: null,
    isSubmitting: false
};

// ============================================
// DOM Elements
// ============================================

const elements = {
    // Screens
    reportScreen: document.getElementById('report-screen'),
    statsScreen: document.getElementById('stats-screen'),

    // Buttons
    statsBtn: document.getElementById('stats-btn'),
    backBtn: document.getElementById('back-btn'),
    captureBtn: document.getElementById('capture-btn'),
    retakeBtn: document.getElementById('retake-btn'),
    submitBtn: document.getElementById('submit-btn'),
    adjustLocationBtn: document.getElementById('adjust-location-btn'),

    // Photo
    photoInput: document.getElementById('photo-input'),
    photoSection: document.getElementById('photo-section'),
    previewSection: document.getElementById('preview-section'),
    photoPreview: document.getElementById('photo-preview'),

    // AI
    aiAnalysis: document.getElementById('ai-analysis'),
    aiResult: document.getElementById('ai-result'),
    trashType: document.getElementById('trash-type'),
    confidenceValue: document.getElementById('confidence-value'),
    typeButtons: document.getElementById('type-buttons'),

    // Location
    locationSection: document.getElementById('location-section'),
    locationStatus: document.getElementById('location-status'),
    locationDisplay: document.getElementById('location-display'),
    addressEl: document.getElementById('address'),
    districtEl: document.getElementById('district'),
    manualLocation: document.getElementById('manual-location'),
    streetInput: document.getElementById('street-input'),
    districtSelect: document.getElementById('district-select'),

    // Note
    noteSection: document.getElementById('note-section'),
    noteInput: document.getElementById('note-input'),

    // Toast
    toast: document.getElementById('success-toast'),

    // Stats elements
    personalTotal: document.getElementById('personal-total'),
    personalWeek: document.getElementById('personal-week'),
    personalMonth: document.getElementById('personal-month'),
    userDistrict: document.getElementById('user-district'),
    districtChart: document.getElementById('district-chart'),
    districtTotal: document.getElementById('district-total'),
    districtRank: document.getElementById('district-rank'),
    trashBreakdown: document.getElementById('trash-breakdown'),
    cityTotal: document.getElementById('city-total'),
    recentList: document.getElementById('recent-list')
};

// ============================================
// AI Simulation (would connect to real AI API)
// ============================================

function simulateAIAnalysis(imageData) {
    return new Promise((resolve) => {
        // Simulate AI processing time (fast!)
        const delay = 800 + Math.random() * 700;

        setTimeout(() => {
            // Simulate AI detection with weighted probabilities
            const weights = [
                { type: 'plastic_bag', weight: 20 },
                { type: 'bottle', weight: 18 },
                { type: 'can', weight: 15 },
                { type: 'cigarette', weight: 15 },
                { type: 'paper', weight: 12 },
                { type: 'food_waste', weight: 8 },
                { type: 'dog_waste', weight: 5 },
                { type: 'glass', weight: 3 },
                { type: 'other', weight: 4 }
            ];

            const totalWeight = weights.reduce((sum, w) => sum + w.weight, 0);
            let random = Math.random() * totalWeight;

            let detectedType = 'other';
            for (const item of weights) {
                random -= item.weight;
                if (random <= 0) {
                    detectedType = item.type;
                    break;
                }
            }

            // Simulate confidence (usually high for clear photos)
            const confidence = 75 + Math.random() * 20;

            resolve({
                type: detectedType,
                confidence: Math.round(confidence)
            });
        }, delay);
    });
}

// ============================================
// Geolocation & Address Lookup
// ============================================

function getCurrentLocation() {
    return new Promise((resolve, reject) => {
        if (!navigator.geolocation) {
            reject(new Error('Geolocation not supported'));
            return;
        }

        navigator.geolocation.getCurrentPosition(
            (position) => {
                resolve({
                    lat: position.coords.latitude,
                    lng: position.coords.longitude,
                    accuracy: position.coords.accuracy
                });
            },
            (error) => {
                reject(error);
            },
            {
                enableHighAccuracy: true,
                timeout: 10000,
                maximumAge: 60000
            }
        );
    });
}

// Reverse geocoding using Nominatim (free, no API key needed)
async function reverseGeocode(lat, lng) {
    try {
        const response = await fetch(
            `https://nominatim.openstreetmap.org/reverse?lat=${lat}&lon=${lng}&format=json&addressdetails=1`,
            {
                headers: {
                    'Accept-Language': 'nl',
                    'User-Agent': 'GhentTrashReporter/1.0'
                }
            }
        );

        if (!response.ok) throw new Error('Geocoding failed');

        const data = await response.json();
        const address = data.address;

        // Build street address
        let streetAddress = '';
        if (address.road) {
            streetAddress = address.road;
            if (address.house_number) {
                streetAddress += ' ' + address.house_number;
            }
        } else if (address.pedestrian) {
            streetAddress = address.pedestrian;
        } else {
            streetAddress = data.display_name.split(',')[0];
        }

        // Determine district
        let district = 'centrum';
        const suburb = (address.suburb || address.neighbourhood || address.quarter || '').toLowerCase();
        const city_district = (address.city_district || '').toLowerCase();

        for (const d of GHENT_DISTRICTS) {
            if (suburb.includes(d) || city_district.includes(d)) {
                district = d;
                break;
            }
        }

        return {
            street: streetAddress,
            district: district,
            raw: data
        };
    } catch (error) {
        console.error('Reverse geocoding error:', error);
        return null;
    }
}

// ============================================
// Local Storage & Data Management
// ============================================

function getReports() {
    const stored = localStorage.getItem(STORAGE_KEYS.reports);
    return stored ? JSON.parse(stored) : [];
}

function saveReport(report) {
    const reports = getReports();
    report.id = Date.now();
    report.timestamp = new Date().toISOString();
    reports.push(report);
    localStorage.setItem(STORAGE_KEYS.reports, JSON.stringify(reports));
    return report;
}

function getUserDistrict() {
    return localStorage.getItem(STORAGE_KEYS.userDistrict) || 'centrum';
}

function setUserDistrict(district) {
    localStorage.setItem(STORAGE_KEYS.userDistrict, district);
}

// ============================================
// UI Updates
// ============================================

function showElement(el) {
    el.classList.remove('hidden');
}

function hideElement(el) {
    el.classList.add('hidden');
}

function updateSubmitButton() {
    const hasType = state.selectedType || state.detectedType;
    const hasLocation = state.address || elements.streetInput.value;

    elements.submitBtn.disabled = !hasType || !hasLocation;
}

function showToast() {
    showElement(elements.toast);
    elements.toast.classList.add('show');

    setTimeout(() => {
        elements.toast.classList.remove('show');
        setTimeout(() => hideElement(elements.toast), 300);
    }, 3000);
}

function resetForm() {
    state.currentPhoto = null;
    state.detectedType = null;
    state.selectedType = null;
    state.location = null;
    state.address = null;
    state.district = null;

    showElement(elements.photoSection);
    hideElement(elements.previewSection);
    hideElement(elements.aiResult);
    hideElement(elements.locationSection);
    hideElement(elements.noteSection);
    hideElement(elements.submitBtn);

    elements.noteInput.value = '';
    elements.streetInput.value = '';
    elements.districtSelect.value = '';
    elements.photoInput.value = '';

    // Reset type button selections
    document.querySelectorAll('.type-btn').forEach(btn => {
        btn.classList.remove('selected');
    });
}

// ============================================
// Photo Handling
// ============================================

async function handlePhotoCapture(file) {
    // Show preview
    const reader = new FileReader();
    reader.onload = (e) => {
        elements.photoPreview.src = e.target.result;
        state.currentPhoto = e.target.result;
    };
    reader.readAsDataURL(file);

    // Update UI
    hideElement(elements.photoSection);
    showElement(elements.previewSection);
    showElement(elements.aiAnalysis);
    hideElement(elements.aiResult);

    // Start AI analysis
    try {
        const result = await simulateAIAnalysis(file);
        state.detectedType = result.type;

        const trashInfo = TRASH_TYPES.find(t => t.id === result.type);
        elements.trashType.textContent = `${trashInfo.icon} ${trashInfo.label}`;
        elements.confidenceValue.textContent = `${result.confidence}%`;

        // Render correction buttons
        renderTypeButtons();

        hideElement(elements.aiAnalysis);
        showElement(elements.aiResult);

        // Show location section and start getting location
        showElement(elements.locationSection);
        showElement(elements.noteSection);
        showElement(elements.submitBtn);

        getLocationForReport();
        updateSubmitButton();

    } catch (error) {
        console.error('AI analysis failed:', error);
        // Show manual type selection
        state.detectedType = null;
        renderTypeButtons();
        hideElement(elements.aiAnalysis);
        showElement(elements.aiResult);
        elements.trashType.textContent = 'Could not detect - please select:';
        elements.confidenceValue.textContent = '-';
    }
}

function renderTypeButtons() {
    elements.typeButtons.innerHTML = TRASH_TYPES.slice(0, 8).map(type => `
        <button class="type-btn ${type.id === state.detectedType ? 'selected' : ''}"
                data-type="${type.id}">
            ${type.icon} ${type.label}
        </button>
    `).join('');

    // Add click handlers
    elements.typeButtons.querySelectorAll('.type-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            // Remove selected from all
            elements.typeButtons.querySelectorAll('.type-btn').forEach(b => {
                b.classList.remove('selected');
            });
            btn.classList.add('selected');
            state.selectedType = btn.dataset.type;

            const trashInfo = TRASH_TYPES.find(t => t.id === state.selectedType);
            elements.trashType.textContent = `${trashInfo.icon} ${trashInfo.label}`;

            updateSubmitButton();
        });
    });
}

// ============================================
// Location Handling
// ============================================

async function getLocationForReport() {
    showElement(elements.locationStatus);
    hideElement(elements.locationDisplay);
    hideElement(elements.adjustLocationBtn);
    hideElement(elements.manualLocation);

    try {
        const location = await getCurrentLocation();
        state.location = location;

        const addressData = await reverseGeocode(location.lat, location.lng);

        if (addressData) {
            state.address = addressData.street;
            state.district = addressData.district;

            elements.addressEl.textContent = addressData.street;
            elements.districtEl.textContent = formatDistrictName(addressData.district);

            hideElement(elements.locationStatus);
            showElement(elements.locationDisplay);
            showElement(elements.adjustLocationBtn);

            // Save user's district for stats
            setUserDistrict(addressData.district);
        } else {
            throw new Error('Could not get address');
        }
    } catch (error) {
        console.error('Location error:', error);
        hideElement(elements.locationStatus);
        showElement(elements.manualLocation);
    }

    updateSubmitButton();
}

function formatDistrictName(district) {
    return district.split('-').map(word =>
        word.charAt(0).toUpperCase() + word.slice(1)
    ).join('-');
}

// ============================================
// Form Submission
// ============================================

async function handleSubmit() {
    if (state.isSubmitting) return;
    state.isSubmitting = true;

    // Update button state
    elements.submitBtn.querySelector('.btn-text').classList.add('hidden');
    elements.submitBtn.querySelector('.btn-loading').classList.remove('hidden');
    elements.submitBtn.disabled = true;

    // Gather report data
    const report = {
        type: state.selectedType || state.detectedType,
        photo: state.currentPhoto,
        location: state.location,
        address: state.address || elements.streetInput.value,
        district: state.district || elements.districtSelect.value || 'centrum',
        note: elements.noteInput.value,
        timestamp: new Date().toISOString()
    };

    // Simulate network delay (would be real API call)
    await new Promise(resolve => setTimeout(resolve, 800));

    // Save locally
    saveReport(report);

    // Update user district
    if (report.district) {
        setUserDistrict(report.district);
    }

    // Reset UI
    state.isSubmitting = false;
    elements.submitBtn.querySelector('.btn-text').classList.remove('hidden');
    elements.submitBtn.querySelector('.btn-loading').classList.add('hidden');

    // Show success
    showToast();
    resetForm();
}

// ============================================
// Stats Screen
// ============================================

function showStats() {
    hideElement(elements.reportScreen);
    elements.reportScreen.classList.remove('active');
    showElement(elements.statsScreen);
    elements.statsScreen.classList.add('active');

    updateStats();
}

function hideStats() {
    hideElement(elements.statsScreen);
    elements.statsScreen.classList.remove('active');
    showElement(elements.reportScreen);
    elements.reportScreen.classList.add('active');
}

function updateStats() {
    const reports = getReports();
    const userDistrict = getUserDistrict();
    const now = new Date();
    const weekAgo = new Date(now - 7 * 24 * 60 * 60 * 1000);
    const monthAgo = new Date(now - 30 * 24 * 60 * 60 * 1000);

    // Personal stats
    const weekReports = reports.filter(r => new Date(r.timestamp) > weekAgo);
    const monthReports = reports.filter(r => new Date(r.timestamp) > monthAgo);

    elements.personalTotal.textContent = reports.length;
    elements.personalWeek.textContent = weekReports.length;
    elements.personalMonth.textContent = monthReports.length;

    // District stats
    elements.userDistrict.textContent = formatDistrictName(userDistrict);

    // Generate simulated district data (in real app, from API)
    const districtData = generateDistrictStats(reports, userDistrict);
    renderDistrictChart(districtData, userDistrict);

    const userDistrictData = districtData.find(d => d.district === userDistrict);
    elements.districtTotal.textContent = userDistrictData ? userDistrictData.count : 0;

    // Calculate rank (lower reports = cleaner = better rank)
    const sortedByCount = [...districtData].sort((a, b) => a.count - b.count);
    const rank = sortedByCount.findIndex(d => d.district === userDistrict) + 1;
    elements.districtRank.textContent = `#${rank}`;

    // Trash breakdown
    renderTrashBreakdown(reports);

    // City total
    const totalCityReports = districtData.reduce((sum, d) => sum + d.count, 0);
    elements.cityTotal.textContent = totalCityReports;

    // Recent reports in area
    renderRecentReports(reports, userDistrict);
}

function generateDistrictStats(userReports, userDistrict) {
    // Mix real user reports with simulated city-wide data
    const stats = {};

    // Initialize all districts with simulated base data
    GHENT_DISTRICTS.forEach(d => {
        stats[d] = Math.floor(Math.random() * 50) + 10;
    });

    // Add user's actual reports
    userReports.forEach(r => {
        if (r.district && stats[r.district] !== undefined) {
            stats[r.district]++;
        }
    });

    return Object.entries(stats).map(([district, count]) => ({
        district,
        count
    }));
}

function renderDistrictChart(data, userDistrict) {
    // Get top 7 districts by reports
    const sorted = [...data].sort((a, b) => b.count - a.count).slice(0, 7);
    const maxCount = Math.max(...sorted.map(d => d.count));

    elements.districtChart.innerHTML = sorted.map(d => {
        const height = (d.count / maxCount) * 80;
        const isUser = d.district === userDistrict;
        const shortName = d.district.slice(0, 3).toUpperCase();

        return `
            <div class="chart-bar ${isUser ? 'highlight' : ''}"
                 style="height: ${height}px"
                 title="${formatDistrictName(d.district)}: ${d.count} reports">
                <span class="chart-bar-label">${shortName}</span>
            </div>
        `;
    }).join('');
}

function renderTrashBreakdown(reports) {
    // Count by type
    const counts = {};
    reports.forEach(r => {
        counts[r.type] = (counts[r.type] || 0) + 1;
    });

    // Add simulated city data
    TRASH_TYPES.forEach(t => {
        counts[t.id] = (counts[t.id] || 0) + Math.floor(Math.random() * 30);
    });

    const total = Object.values(counts).reduce((a, b) => a + b, 0);

    // Get top 5
    const sorted = Object.entries(counts)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 5);

    elements.trashBreakdown.innerHTML = sorted.map(([typeId, count]) => {
        const type = TRASH_TYPES.find(t => t.id === typeId) || TRASH_TYPES[TRASH_TYPES.length - 1];
        const percentage = Math.round((count / total) * 100);

        return `
            <div class="breakdown-item">
                <div class="breakdown-icon">${type.icon}</div>
                <div class="breakdown-bar">
                    <div class="breakdown-fill" style="width: ${percentage}%"></div>
                    <span class="breakdown-label">${percentage}%</span>
                </div>
            </div>
        `;
    }).join('');
}

function renderRecentReports(reports, userDistrict) {
    // Filter to user's district and recent
    let recent = reports
        .filter(r => r.district === userDistrict)
        .sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp))
        .slice(0, 5);

    // If not enough, add some simulated ones
    while (recent.length < 3) {
        const randomType = TRASH_TYPES[Math.floor(Math.random() * TRASH_TYPES.length)];
        recent.push({
            type: randomType.id,
            address: `${['Veldstraat', 'Korenmarkt', 'Sint-Pietersplein', 'Coupure', 'Graslei'][Math.floor(Math.random() * 5)]}`,
            timestamp: new Date(Date.now() - Math.random() * 24 * 60 * 60 * 1000).toISOString()
        });
    }

    elements.recentList.innerHTML = recent.slice(0, 5).map(r => {
        const type = TRASH_TYPES.find(t => t.id === r.type) || TRASH_TYPES[TRASH_TYPES.length - 1];
        const time = getRelativeTime(new Date(r.timestamp));

        return `
            <div class="recent-item">
                <div class="recent-icon">${type.icon}</div>
                <div class="recent-info">
                    <div class="recent-type">${type.label}</div>
                    <div class="recent-location">${r.address || 'Unknown location'}</div>
                </div>
                <div class="recent-time">${time}</div>
            </div>
        `;
    }).join('');
}

function getRelativeTime(date) {
    const now = new Date();
    const diff = now - date;
    const minutes = Math.floor(diff / 60000);
    const hours = Math.floor(diff / 3600000);
    const days = Math.floor(diff / 86400000);

    if (minutes < 1) return 'Just now';
    if (minutes < 60) return `${minutes}m ago`;
    if (hours < 24) return `${hours}h ago`;
    return `${days}d ago`;
}

// ============================================
// Event Listeners
// ============================================

function initEventListeners() {
    // Photo capture
    elements.captureBtn.addEventListener('click', () => {
        elements.photoInput.click();
    });

    elements.photoInput.addEventListener('change', (e) => {
        if (e.target.files && e.target.files[0]) {
            handlePhotoCapture(e.target.files[0]);
        }
    });

    elements.retakeBtn.addEventListener('click', () => {
        resetForm();
    });

    // Location
    elements.adjustLocationBtn.addEventListener('click', () => {
        hideElement(elements.locationDisplay);
        hideElement(elements.adjustLocationBtn);
        showElement(elements.manualLocation);
        elements.streetInput.value = state.address || '';
        elements.districtSelect.value = state.district || '';
    });

    elements.streetInput.addEventListener('input', updateSubmitButton);
    elements.districtSelect.addEventListener('change', () => {
        state.district = elements.districtSelect.value;
        updateSubmitButton();
    });

    // Submit
    elements.submitBtn.addEventListener('click', handleSubmit);

    // Stats navigation
    elements.statsBtn.addEventListener('click', showStats);
    elements.backBtn.addEventListener('click', hideStats);
}

// ============================================
// Initialize App
// ============================================

function init() {
    initEventListeners();

    // Add some demo data if first visit
    const reports = getReports();
    if (reports.length === 0) {
        // Seed with a few demo reports
        const demoReports = [
            { type: 'plastic_bag', address: 'Veldstraat 12', district: 'centrum', timestamp: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString() },
            { type: 'cigarette', address: 'Korenmarkt', district: 'centrum', timestamp: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000).toISOString() }
        ];
        demoReports.forEach(r => saveReport(r));
    }

    console.log('🗑️ Ghent Trash Reporter initialized');
}

// Start the app
document.addEventListener('DOMContentLoaded', init);
