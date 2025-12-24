// ==================== FIREBASE CONFIGURATION ====================

// js/firebase-config.js
console.log("Loading Firebase configuration...");

// Check if Firebase is available
if (typeof firebase === 'undefined') {
    console.error("Firebase SDK not loaded. Make sure you included Firebase scripts.");
} else {
    console.log("Firebase SDK loaded successfully");
}

const firebaseConfig = {
    apiKey: "AIzaSyByLB1hSsZmPkhYGNZ3Tedz2-Jz1at2rHM",
    authDomain: "smartfarming-9bea6.firebaseapp.com",
    projectId: "smartfarming-9bea6",
    storageBucket: "smartfarming-9bea6.firebasestorage.app",
    messagingSenderId: "1016288483304",
    appId: "1:1016288483304:android:244032b6aa4596d67cb65d"
};

// Global variables for Firebase
let app, db, analysesCollection;

try {
    // Initialize Firebase
    app = firebase.initializeApp(firebaseConfig);
    console.log("Firebase app initialized");
    
    // Initialize Firestore
    db = firebase.firestore();
    console.log("Firestore initialized");
    
    // Reference to the analyses collection
    analysesCollection = db.collection("farmAnalyses");
    console.log("Firestore collection reference created");
    
    // Initialize Analytics
    if (firebase.analytics) {
        const analytics = firebase.analytics();
        console.log("Analytics initialized");
    }
    
    console.log("Firebase initialized successfully!");
} catch (error) {
    console.error("Error initializing Firebase:", error);
}

// Export Firebase services for use in other files
window.firebaseApp = app;
window.firestoreDB = db;
window.analysesCollectionRef = analysesCollection;

// ==================== DOM ELEMENTS ====================
const regionSelect = document.getElementById('region');
const soilTypeSelect = document.getElementById('soilType');
const waterAvailabilitySelect = document.getElementById('waterAvailability');
const farmSizeInput = document.getElementById('farmSize');
const budgetSelect = document.getElementById('budget');
const experienceSelect = document.getElementById('experience');
const cropGoalSelect = document.getElementById('cropGoal');
const analyzeBtn = document.getElementById('analyzeBtn');
const saveBtn = document.getElementById('saveBtn');
const resetBtn = document.getElementById('resetBtn');
const loadingIndicator = document.getElementById('loadingIndicator');
const resultsContent = document.getElementById('resultsContent');
const noData = document.querySelector('.no-data');
const statusMessage = document.getElementById('statusMessage');

// Recommendation card elements
const cropRecommendation = document.getElementById('cropRecommendation').querySelector('.card-content');
const irrigationRecommendation = document.getElementById('irrigationRecommendation').querySelector('.card-content');
const fertilizerRecommendation = document.getElementById('fertilizerRecommendation').querySelector('.card-content');
const pestRecommendation = document.getElementById('pestRecommendation').querySelector('.card-content');
const techRecommendation = document.getElementById('techRecommendation').querySelector('.card-content');

// Current analysis data
let currentAnalysis = null;

// ==================== FIREBASE FUNCTIONS ====================

/**
 * Save analysis to Firebase Firestore
 */
async function saveAnalysisToFirebase() {
    if (!currentAnalysis) {
        showStatus("No analysis data to save. Please analyze first.", "error");
        return null;
    }

    // Check if Firebase is available - use the global variables
    const db = window.firestoreDB;
    const analysesCollection = window.analysesCollectionRef;
    
    if (!db || !analysesCollection) {
        showStatus("Firebase is not available. Cannot save to cloud.", "error");
        console.error("Firebase not initialized. db:", db, "analysesCollection:", analysesCollection);
        return null;
    }

    try {
        showStatus("Saving analysis to cloud...", "info");
        
        // Create a unique ID for this analysis
        const analysisId = generateAnalysisId();
        
        // Prepare analysis data
        const analysisData = {
            ...currentAnalysis,
            analysisId: analysisId,
            timestamp: new Date().toISOString(),
            createdAt: firebase.firestore.FieldValue.serverTimestamp()
        };
        
        console.log("Saving to Firestore:", analysisData);
        
        // Save to Firebase
        await analysesCollection.doc(analysisId).set(analysisData);
        
        // Log analytics event
        if (firebase.analytics) {
            firebase.analytics().logEvent('analysis_saved', {
                region: currentAnalysis.region,
                soil_type: currentAnalysis.soil,
                farm_size: currentAnalysis.farmSize
            });
        }
        
        showStatus("Analysis saved successfully to cloud!", "success");
        
        // Create a shareable link
        const shareLink = `${window.location.origin}${window.location.pathname}?analysis=${analysisId}`;
        showStatus(`Shareable link created. Analysis ID: ${analysisId}`, "info", 5000);
        console.log("Shareable link:", shareLink);
        
        return analysisId;
    } catch (error) {
        console.error("Error saving to Firebase:", error);
        showStatus("Failed to save analysis: " + error.message, "error");
        return null;
    }
}

/**
 * Generate a unique ID for analysis
 */
function generateAnalysisId() {
    return 'analysis_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9);
}

/**
 * Load analysis from Firebase by ID
 */
async function loadAnalysisFromFirebase(analysisId) {
    try {
        showStatus("Loading analysis...", "info");
        
        const db = window.firestoreDB;
        const analysesCollection = window.analysesCollectionRef;
        
        if (!db || !analysesCollection) {
            showStatus("Firebase is not available.", "error");
            return null;
        }
        
        const doc = await analysesCollection.doc(analysisId).get();
        
        if (doc.exists) {
            const data = doc.data();
            currentAnalysis = data;
            
            // Populate form fields
            populateFormWithAnalysis(data);
            
            // Generate recommendations
            generateRecommendations();
            showResults();
            
            showStatus("Analysis loaded successfully!", "success");
            return data;
        } else {
            showStatus("Analysis not found.", "error");
            return null;
        }
    } catch (error) {
        console.error("Error loading from Firebase:", error);
        showStatus("Failed to load analysis.", "error");
        return null;
    }
}

/**
 * Get all saved analyses (for future implementation)
 */
async function getAllAnalyses() {
    try {
        const db = window.firestoreDB;
        const analysesCollection = window.analysesCollectionRef;
        
        if (!db || !analysesCollection) {
            console.error("Firebase not initialized");
            return [];
        }
        
        const snapshot = await analysesCollection.orderBy('createdAt', 'desc').limit(10).get();
        const analyses = [];
        snapshot.forEach(doc => {
            analyses.push({ id: doc.id, ...doc.data() });
        });
        return analyses;
    } catch (error) {
        console.error("Error fetching analyses:", error);
        return [];
    }
}

/**
 * Log event to Firebase Analytics
 */
function logFirebaseEvent(eventName, eventParams = {}) {
    if (firebase.analytics) {
        firebase.analytics().logEvent(eventName, eventParams);
    }
}

// ==================== STATUS MESSAGE FUNCTIONS ====================

/**
 * Show status message
 */
function showStatus(message, type = "info", duration = 3000) {
    if (!statusMessage) return;
    
    statusMessage.textContent = message;
    statusMessage.className = `status-message ${type}`;
    statusMessage.style.display = 'block';
    
    if (duration > 0) {
        setTimeout(() => {
            statusMessage.style.display = 'none';
        }, duration);
    }
}

// ==================== FORM FUNCTIONS ====================

/**
 * Populate form with analysis data
 */
function populateFormWithAnalysis(data) {
    if (data.region) regionSelect.value = data.region;
    if (data.soil) soilTypeSelect.value = data.soil;
    if (data.water) waterAvailabilitySelect.value = data.water;
    if (data.farmSize) farmSizeInput.value = data.farmSize;
    if (data.budget) budgetSelect.value = data.budget;
    if (data.experience) experienceSelect.value = data.experience;
    if (data.goal) cropGoalSelect.value = data.goal;
}

/**
 * Get form data as object
 */
function getFormData() {
    return {
        region: regionSelect.value,
        soil: soilTypeSelect.value,
        water: waterAvailabilitySelect.value,
        farmSize: parseInt(farmSizeInput.value) || 10,
        budget: budgetSelect.value,
        experience: experienceSelect.value,
        goal: cropGoalSelect.value
    };
}

/**
 * Validate form inputs
 */
function validateForm() {
    if (!regionSelect.value) {
        showStatus("Please select your region/climate zone.", "error");
        regionSelect.focus();
        return false;
    }
    if (!soilTypeSelect.value) {
        showStatus("Please select your soil type.", "error");
        soilTypeSelect.focus();
        return false;
    }
    if (!waterAvailabilitySelect.value) {
        showStatus("Please select water availability.", "error");
        waterAvailabilitySelect.focus();
        return false;
    }
    if (!budgetSelect.value) {
        showStatus("Please select your budget level.", "error");
        budgetSelect.focus();
        return false;
    }
    if (!experienceSelect.value) {
        showStatus("Please select your farming experience.", "error");
        experienceSelect.focus();
        return false;
    }
    if (!cropGoalSelect.value) {
        showStatus("Please select your primary crop goal.", "error");
        cropGoalSelect.focus();
        return false;
    }
    return true;
}

// ==================== KNOWLEDGE BASE ====================

const knowledgeBase = {
    // Crop recommendations based on multiple factors
    crops: {
        tropical: {
            clay: ["Rice", "Banana", "Sugarcane", "Taro"],
            sandy: ["Pineapple", "Cassava", "Watermelon", "Papaya"],
            loamy: ["Mango", "Coffee", "Cocoa", "Black pepper"],
            silty: ["Rice", "Banana", "Vegetables", "Taro"],
            chalky: ["Mango", "Cashew", "Guava", "Dragon fruit"],
            peaty: ["Rice", "Taro", "Cabbage", "Spinach"]
        },
        subtropical: {
            clay: ["Rice", "Wheat", "Soybean", "Cotton"],
            sandy: ["Peanuts", "Sweet potato", "Tomato", "Melon"],
            loamy: ["Corn", "Tomato", "Pepper", "Citrus"],
            silty: ["Rice", "Wheat", "Barley", "Vegetables"],
            chalky: ["Grapes", "Olives", "Almonds", "Lavender"],
            peaty: ["Rice", "Celery", "Onions", "Carrots"]
        },
        temperate: {
            clay: ["Wheat", "Barley", "Oats", "Potatoes"],
            sandy: ["Carrots", "Radishes", "Asparagus", "Strawberries"],
            loamy: ["Corn", "Beans", "Tomatoes", "Cucumbers"],
            silty: ["Wheat", "Barley", "Lettuce", "Spinach"],
            chalky: ["Lavender", "Sage", "Oregano", "Grapes"],
            peaty: ["Potatoes", "Celery", "Onions", "Blueberries"]
        },
        arid: {
            clay: ["Dates", "Olives", "Pomegranates", "Alfalfa"],
            sandy: ["Cactus", "Agave", "Millet", "Sorghum"],
            loamy: ["Grapes", "Olives", "Almonds", "Figs"],
            silty: ["Wheat", "Barley", "Onions", "Garlic"],
            chalky: ["Olives", "Almonds", "Figs", "Pistachios"],
            peaty: ["Onions", "Garlic", "Carrots", "Potatoes"]
        },
        mediterranean: {
            clay: ["Grapes", "Olives", "Wheat", "Lentils"],
            sandy: ["Tomatoes", "Eggplants", "Peppers", "Artichokes"],
            loamy: ["Grapes", "Olives", "Almonds", "Figs"],
            silty: ["Wheat", "Barley", "Chickpeas", "Lentils"],
            chalky: ["Lavender", "Rosemary", "Thyme", "Olives"],
            peaty: ["Tomatoes", "Peppers", "Eggplants", "Zucchini"]
        }
    },
    
    // Irrigation strategies based on water availability
    irrigation: {
        high: {
            tropical: "Drip irrigation with automated scheduling. Consider rainwater harvesting for supplemental use.",
            subtropical: "Sprinkler or drip irrigation with moisture sensors to optimize water usage.",
            temperate: "Center-pivot or drip irrigation. Implement soil moisture monitoring.",
            arid: "High-efficiency drip irrigation with mulch to reduce evaporation. Consider desalination if near coast.",
            mediterranean: "Drip irrigation with automated scheduling. Use drought-resistant crop varieties."
        },
        medium: {
            tropical: "Drip irrigation with rainwater harvesting. Schedule irrigation during cooler parts of the day.",
            subtropical: "Drip irrigation with moisture sensors. Implement mulching to retain soil moisture.",
            temperate: "Drip or soaker hose irrigation. Use weather-based scheduling.",
            arid: "High-efficiency drip irrigation with mulching. Consider greywater recycling if available.",
            mediterranean: "Drip irrigation with drought-resistant crops. Implement mulching extensively."
        },
        low: {
            tropical: "Precision drip irrigation only. Maximize rainwater harvesting and storage.",
            subtropical: "Precision drip irrigation with drought-resistant crops. Maximize organic matter in soil.",
            temperate: "Drip irrigation for high-value crops only. Implement extensive mulching.",
            arid: "Ultra-high efficiency drip irrigation. Consider hydroponics for high-value crops.",
            mediterranean: "Precision drip irrigation with extensive mulching. Focus on drought-resistant crops."
        }
    },
    
    // Fertilization plans based on soil type and budget
    fertilization: {
        clay: {
            low: "Focus on organic matter addition (compost, manure). Use slow-release organic fertilizers.",
            medium: "Balanced NPK fertilizer with organic amendments. Regular soil testing recommended.",
            high: "Precision fertilization based on soil testing. Consider controlled-release fertilizers and micronutrients."
        },
        sandy: {
            low: "Frequent application of organic compost. Use cover crops to improve soil structure.",
            medium: "Slow-release fertilizers with organic matter. Split applications to reduce leaching.",
            high: "Controlled-release fertilizers with soil conditioners. Regular soil testing and precision application."
        },
        loamy: {
            low: "Maintain with compost and manure. Use legume cover crops for nitrogen fixation.",
            medium: "Balanced NPK fertilizers with occasional organic amendments. Soil testing every 2-3 years.",
            high: "Precision fertilization based on crop requirements and soil testing. Consider fertigation."
        },
        silty: {
            low: "Organic matter additions to improve structure. Use compost and green manure.",
            medium: "Balanced fertilizers with attention to nitrogen management. Regular soil testing.",
            high: "Precision fertilization with emphasis on nitrogen management. Consider slow-release formulations."
        },
        chalky: {
            low: "Acidic organic matter (peat, pine needles) to lower pH. Use sulfur-based fertilizers.",
            medium: "Specialized fertilizers for alkaline soils. Regular pH monitoring and adjustment.",
            high: "Precision acidifying fertilizers. Consider micronutrient chelates to prevent deficiencies."
        },
        peaty: {
            low: "Lime to raise pH. Use phosphorus and potassium fertilizers with minimal nitrogen.",
            medium: "Balanced fertilizers with pH adjustment. Drainage improvement is crucial.",
            high: "Precision fertilization with drainage management. Regular soil testing for pH and nutrients."
        }
    },
    
    // Pest management strategies
    pestManagement: {
        tropical: {
            beginner: "Use physical barriers and traps. Plant pest-repelling companion plants like marigolds.",
            intermediate: "Implement integrated pest management (IPM). Use biopesticides and beneficial insects.",
            expert: "Advanced IPM with monitoring systems. Use pheromone traps and selective pesticides only when needed."
        },
        subtropical: {
            beginner: "Regular monitoring and manual removal. Use row covers and companion planting.",
            intermediate: "IPM with biological controls. Rotate crops to break pest cycles.",
            expert: "Advanced IPM with precision spraying. Use pest forecasting models and resistant varieties."
        },
        temperate: {
            beginner: "Physical barriers and manual removal. Use companion planting and encourage beneficial insects.",
            intermediate: "IPM with biological controls. Implement crop rotation and resistant varieties.",
            expert: "Advanced IPM with monitoring systems. Use precision application of pesticides only when thresholds are exceeded."
        },
        arid: {
            beginner: "Focus on plant health. Use physical barriers and trap crops.",
            intermediate: "IPM with emphasis on cultural controls. Use reflective mulches and beneficial insects.",
            expert: "Advanced IPM with monitoring. Use precision application and drought-tolerant, pest-resistant varieties."
        },
        mediterranean: {
            beginner: "Companion planting and physical barriers. Encourage natural predators.",
            intermediate: "IPM with biological controls. Use trap crops and resistant varieties.",
            expert: "Advanced IPM with monitoring systems. Use precision application and pheromone disruption."
        }
    },
    
    // Technology recommendations based on budget and farm size
    technology: {
        low: {
            small: "Manual tools, basic irrigation timer, weather station app on smartphone.",
            medium: "Basic drip irrigation system, soil moisture meters, farm management app.",
            large: "Drip irrigation with simple automation, weather station, basic farm management software."
        },
        medium: {
            small: "Automated drip irrigation, soil sensors, drone for field monitoring, farm management software.",
            medium: "Smart irrigation system, multiple soil sensors, drone mapping, crop monitoring software.",
            large: "Automated irrigation with weather integration, sensor network, drone fleet, farm management platform."
        },
        high: {
            small: "Full IoT sensor network, automated irrigation and fertigation, AI-based crop monitoring.",
            medium: "Comprehensive precision agriculture system: IoT sensors, automation, AI analytics, robotics.",
            large: "Full smart farming system: IoT network, automation, AI decision support, autonomous vehicles, blockchain traceability."
        }
    }
};

// ==================== RECOMMENDATION FUNCTIONS ====================

/**
 * Get crop recommendations
 */
function getCropRecommendations(region, soil, water, budget, goal) {
    let baseCrops = knowledgeBase.crops[region]?.[soil] || ["Mixed vegetables", "Legumes", "Grains"];
    
    // Adjust based on water availability
    if (water === "low") {
        baseCrops = baseCrops.filter(crop => 
            !["Rice", "Sugarcane", "Banana"].includes(crop)
        );
        baseCrops.push("Drought-resistant varieties");
    }
    
    // Adjust based on budget
    if (budget === "low") {
        baseCrops = baseCrops.filter(crop => 
            !["Coffee", "Cocoa", "Grapes", "Specialty fruits"].includes(crop)
        );
        baseCrops.push("Local staple crops");
    } else if (budget === "high") {
        baseCrops.push("High-value specialty crops");
    }
    
    // Adjust based on goal
    if (goal === "cash") {
        baseCrops = baseCrops.filter(crop => 
            ["Coffee", "Cocoa", "Grapes", "Specialty fruits", "High-value vegetables"].includes(crop) ||
            crop.includes("High-value")
        );
        if (baseCrops.length < 2) {
            baseCrops.push("High-value herbs", "Medicinal plants");
        }
    } else if (goal === "subsistence") {
        baseCrops = ["Staple grains", "Legumes", "Vegetables", "Root crops"];
    } else if (goal === "organic") {
        baseCrops.push("Organic certification suitable crops");
        baseCrops = baseCrops.filter(crop => 
            !["Cotton", "Conventional high-input crops"].includes(crop)
        );
    }
    
    return baseCrops.slice(0, 5); // Return top 5 recommendations
}

/**
 * Get farm size category
 */
function getFarmSizeCategory(size) {
    if (!size || size <= 0) return "medium";
    if (size < 5) return "small";
    if (size <= 50) return "medium";
    return "large";
}

/**
 * Generate all recommendations
 */
function generateRecommendations() {
    // Get form values
    const formData = getFormData();
    const region = formData.region;
    const soil = formData.soil;
    const water = formData.water;
    const farmSize = formData.farmSize;
    const budget = formData.budget;
    const experience = formData.experience;
    const goal = formData.goal;
    
    const farmSizeCategory = getFarmSizeCategory(farmSize);
    
    // Store current analysis
    currentAnalysis = {
        ...formData,
        farmSizeCategory: farmSizeCategory,
        timestamp: new Date().toISOString()
    };
    
    // 1. Crop Recommendations
    const recommendedCrops = getCropRecommendations(region, soil, water, budget, goal);
    cropRecommendation.innerHTML = `
        <p>Based on your farm conditions, we recommend the following crops:</p>
        <ul>
            ${recommendedCrops.map(crop => `<li><strong>${crop}</strong></li>`).join('')}
        </ul>
        <p class="tip"><i class="fas fa-lightbulb"></i> Consider crop rotation and intercropping to improve soil health and reduce pest pressure.</p>
    `;
    
    // 2. Irrigation Strategy
    const irrigationStrategy = knowledgeBase.irrigation[water]?.[region] || "Drip irrigation with moisture sensors is generally recommended.";
    irrigationRecommendation.innerHTML = `
        <p>${irrigationStrategy}</p>
        <p class="tip"><i class="fas fa-lightbulb"></i> Monitor soil moisture regularly and adjust irrigation based on weather conditions.</p>
    `;
    
    // 3. Fertilization Plan
    const fertilizationPlan = knowledgeBase.fertilization[soil]?.[budget] || "Use balanced NPK fertilizers with organic amendments based on soil test results.";
    fertilizerRecommendation.innerHTML = `
        <p>${fertilizationPlan}</p>
        <p class="tip"><i class="fas fa-lightbulb"></i> Conduct soil testing at least once a year to tailor your fertilization program.</p>
    `;
    
    // 4. Pest Management
    const pestStrategy = knowledgeBase.pestManagement[region]?.[experience] || "Implement Integrated Pest Management (IPM) with regular monitoring.";
    pestRecommendation.innerHTML = `
        <p>${pestStrategy}</p>
        <p class="tip"><i class="fas fa-lightbulb"></i> Encourage natural predators and use pest-resistant crop varieties when available.</p>
    `;
    
    // 5. Technology Suggestions
    const techSuggestion = knowledgeBase.technology[budget]?.[farmSizeCategory] || "Consider basic monitoring tools and farm management software.";
    techRecommendation.innerHTML = `
        <p>${techSuggestion}</p>
        <p class="tip"><i class="fas fa-lightbulb"></i> Start with one or two technologies and expand as you become comfortable with them.</p>
    `;
    
    // Add farm summary
    const farmSummary = document.createElement('div');
    farmSummary.className = 'farm-summary';
    farmSummary.innerHTML = `
        <h4><i class="fas fa-info-circle"></i> Farm Summary</h4>
        <p>Region: <strong>${regionSelect.options[regionSelect.selectedIndex].text}</strong> | 
        Soil: <strong>${soilTypeSelect.options[soilTypeSelect.selectedIndex].text}</strong> | 
        Water: <strong>${waterAvailabilitySelect.options[waterAvailabilitySelect.selectedIndex].text}</strong></p>
        <p>Farm Size: <strong>${farmSize} acres</strong> | 
        Budget: <strong>${budgetSelect.options[budgetSelect.selectedIndex].text}</strong> | 
        Experience: <strong>${experienceSelect.options[experienceSelect.selectedIndex].text}</strong></p>
    `;
    
    resultsContent.insertBefore(farmSummary, resultsContent.firstChild);
    
    // Log analytics event
    logFirebaseEvent('analysis_generated', {
        region: region,
        soil_type: soil,
        farm_size: farmSize
    });
}

/**
 * Show loading indicator
 */
function showLoading() {
    loadingIndicator.style.display = 'flex';
    resultsContent.style.display = 'none';
    noData.style.display = 'none';
}

/**
 * Hide loading indicator
 */
function hideLoading() {
    loadingIndicator.style.display = 'none';
}

/**
 * Show results
 */
function showResults() {
    resultsContent.style.display = 'block';
}

/**
 * Reset form
 */
function resetForm() {
    regionSelect.value = '';
    soilTypeSelect.value = '';
    waterAvailabilitySelect.value = '';
    farmSizeInput.value = '';
    budgetSelect.value = '';
    experienceSelect.value = '';
    cropGoalSelect.value = '';
    currentAnalysis = null;
    
    // Reset recommendation cards to placeholder
    const placeholders = document.querySelectorAll('.placeholder');
    placeholders.forEach(p => {
        p.style.display = 'block';
    });
    
    const cardContents = document.querySelectorAll('.card-content');
    cardContents.forEach(card => {
        if (!card.querySelector('.placeholder')) {
            card.innerHTML = '<p class="placeholder">Recommendations will appear here</p>';
        }
    });
    
    // Remove farm summary if exists
    const farmSummary = document.querySelector('.farm-summary');
    if (farmSummary) {
        farmSummary.remove();
    }
    
    // Show no data message
    resultsContent.style.display = 'none';
    noData.style.display = 'flex';
    
    showStatus("Form reset successfully.", "success");
}

// ==================== EVENT LISTENERS ====================

/**
 * Handle analyze button click
 */
function setupEventListeners() {
    if (analyzeBtn) {
        analyzeBtn.addEventListener('click', function() {
            if (!validateForm()) return;
            
            showLoading();
            
            // Simulate processing time
            setTimeout(() => {
                generateRecommendations();
                hideLoading();
                showResults();
                
                // Smooth scroll to results
                document.querySelector('.results-section').scrollIntoView({ 
                    behavior: 'smooth',
                    block: 'start'
                });
                
                showStatus("Analysis complete! You can now save to cloud.", "success");
            }, 1500);
        });
    } else {
        console.error("Analyze button not found!");
    }
    
    if (saveBtn) {
        saveBtn.addEventListener('click', async function() {
            if (!currentAnalysis) {
                showStatus("Please analyze first before saving.", "error");
                return;
            }
            
            const saveBtn = document.getElementById('saveBtn');
            const originalText = saveBtn.innerHTML;
            
            // Show loading state
            saveBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Saving...';
            saveBtn.disabled = true;
            
            try {
                await saveAnalysisToFirebase();
            } finally {
                // Restore button state
                saveBtn.innerHTML = originalText;
                saveBtn.disabled = false;
            }
        });
    } else {
        console.error("Save button not found!");
    }
    
    if (resetBtn) {
        resetBtn.addEventListener('click', resetForm);
    } else {
        console.error("Reset button not found!");
    }
}

// ==================== INITIALIZATION ====================

/**
 * Check URL for analysis ID parameter
 */
function checkUrlForAnalysis() {
    const urlParams = new URLSearchParams(window.location.search);
    const analysisId = urlParams.get('analysis');
    
    if (analysisId) {
        // Load analysis from Firebase
        loadAnalysisFromFirebase(analysisId);
    }
}

/**
 * Initialize the application
 */
function initializeApp() {
    console.log("Initializing Smart Farming Expert System...");
    
    // Set example values for demonstration
    if (regionSelect) regionSelect.value = 'temperate';
    if (soilTypeSelect) soilTypeSelect.value = 'loamy';
    if (waterAvailabilitySelect) waterAvailabilitySelect.value = 'medium';
    if (farmSizeInput) farmSizeInput.value = '25';
    if (budgetSelect) budgetSelect.value = 'medium';
    if (experienceSelect) experienceSelect.value = 'intermediate';
    if (cropGoalSelect) cropGoalSelect.value = 'mixed';
    
    // Setup event listeners
    setupEventListeners();
    
    // Check URL for analysis ID
    checkUrlForAnalysis();
    
    // Log app start event
    logFirebaseEvent('app_started');
    
    console.log("Smart Farming Expert System initialized!");
}

// Initialize when DOM is loaded
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initializeApp);
} else {
    initializeApp();
}