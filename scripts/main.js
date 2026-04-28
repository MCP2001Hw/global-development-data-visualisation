"use strict";

import BivariateMap from "./bivariateMap.js";
import ScatterPlot from "./scatterPlot.js";
import LinePlot from "./lineChart.js";
import MultiLineChart from "./multiLineChart.js";
import StackedAreaChart from "./areaChart.js";

// Load data files
const [db1, db2, db3, db4, topoData] = await Promise.all([
    d3.csv("data/database1.csv"),
    d3.csv("data/database2.csv"),
    d3.csv("data/database3.csv"),
    d3.csv("data/database4.csv"),
    d3.json("data/countries-50m.topo.json"),
]);

// Clean and process database 1 (CO2, GDP data)
const cleanDb1 = db1
    .map((d) => ({
        country: d.Country_Name,
        year: +d.Year,
        co2: parseFloat(d.CO2),
        co2PerCapita: parseFloat(d.Per_Capita_CO2_kg),
        gdpPerCapita: parseFloat(d.GDP_Per_Capita),
        gdp: parseFloat(d.GDP_USD),
    }))
    .filter(
        (d) =>
            !isNaN(d.gdp) &&
            !isNaN(d.gdpPerCapita) &&
            !isNaN(d.co2) &&
            !isNaN(d.co2PerCapita) &&
            !isNaN(d.year) &&
            d.year >= 1980 &&
            d.year <= 2018,
    );

// Clean and process database 2 (life expectancy, unemployment, etc.)
const cleanDb2 = db2
    .map((d) => ({
        country: d.Country_Name,
        year: +d.Year,
        lifeExp: parseFloat(d.Life_expectancy_at_birth_years),
        unemployment: parseFloat(
            d["Unemployment_(%_of_total_labor_force)_(modeled_ILO_estimate)"],
        ),
        power: parseFloat(d["Electric_power_consumption_(kWh_per_capita)"]),
        gdpPerCapita: parseFloat(d["GDP_per_capita_(USD)"]),
    }))
    .filter((d) => !isNaN(d.year) && d.year >= 1980 && d.year <= 2018);

// Clean and process database 3 (renewable energy data)
const cleanDb3 = db3
    .map((d) => ({
        country: d.Country_Name,
        year: +d.Year,
        renewable: parseFloat(d.Renewable_Pct),
        region: d.Region,
    }))
    .filter((d) => !isNaN(d.year) && d.year >= 1980 && d.year <= 2018);

// Clean and process database 4 (renewable energy data)
const cleanDb4 = db4
    .map((d) => ({
        country: d.Country,
        year: +d.Year,
        renewable: parseFloat(d.Renewable_Pct)
    }))
    .filter((d) => !isNaN(d.year) && !isNaN(d.renewable) && d.year >= 1980 && d.year <= 2018
    );

// Combine renewable energy data from both databases by averaging values for overlapping country-year pairs
const combined_Db3Db4 = d3.rollups(

    [...cleanDb3, ...cleanDb4],

    v => d3.mean(v, d => d.renewable),

    d => d.country,
    d => d.year

).flatMap(([country, years]) =>

    years.map(([year, value]) => ({

        country: country,
        year: year,
        renewable: value

    }))

);

// Get unique countries from database 2
const uniqueCountries = [...new Set(cleanDb2.map((d) => d.country))].sort();

// Get all countries for stacked area chart
const allStackedCountries = [
    ...new Set([
        ...combined_Db3Db4.map((d) => d.country),
        ...cleanDb1.map((d) => d.country),
    ]),
].sort();

// Initialize bivariate map
const biviMap = new BivariateMap("#map1", 1200, 900);
biviMap.baseMap(topojson.feature(topoData, topoData.objects.countries));
const mapSlider = document.getElementById("map-year-slider");
const mapPlayBtn = document.getElementById("map-play");
let mapPlayTimer = null;

// Update map based on selected year
function updateMap() {
    const year = +d3.select("#map-year-slider").property("value");
    d3.select("#year-label").text(year);
    biviMap.setData(cleanDb1, year).render().setupSearch();
}

// Play button for map animation
mapPlayBtn.addEventListener("click", function () {
    if (mapPlayTimer) {
        clearInterval(mapPlayTimer);
        mapPlayTimer = null;
        this.textContent = "Play";
    } else {
        this.textContent = "Stop";
        const minYear = parseInt(mapSlider.min);
        const maxYear = parseInt(mapSlider.max);
        mapPlayTimer = setInterval(() => {
            let currentYear = parseInt(mapSlider.value);
            let nextYear = currentYear + 1;
            if (nextYear > maxYear) nextYear = minYear;
            mapSlider.value = nextYear;
            updateMap();
        }, 1000);
    }
});

// Initialize scatter plot
const scatter = new ScatterPlot("#scatter", 1200, 700, [80, 50, 80, 50]);
const scatterSlider = document.getElementById("scatter-slider");
const scatterPlayBtn = document.getElementById("scatter-play");
let scatterPlayTimer = null;

// Update scatter plot for selected year and Y-axis
function updateScatter() {
    const year = +d3.select("#scatter-slider").property("value");
    const selectedY = d3.select("#y-axis-select").property("value");
    d3.select("#scatter-year-label").text(year);

    // Filter data according to the selected year
    const yearData = cleanDb1.filter((d) => d.year === year);

    // Update scatter plot based on Y-axis selection
    if (selectedY === "co2") {
        scatter
            .setTitle(`GDP per capita vs CO2 per Capita (${year})`)
            .setLabels("GDP per capita", "CO2 per Capita")
            .render(yearData, "co2PerCapita", "purple");
    } else {
        const mergedData = yearData
            .map((d1) => {
                // Find matching record in cleanDb2 for life expectancy
                const match = cleanDb2.find(
                    (d2) => d2.country === d1.country && d2.year === d1.year,
                );
                return { ...d1, lifeExp: match ? match.lifeExp : null };
            })
            .filter((d) => d.lifeExp !== null);

        scatter
            .setTitle(`GDP per capita vs Life Expectancy (${year})`)
            .setLabels("GDP per capita", "Life Expectancy (Years)")
            .render(mergedData, "lifeExp", "blue");
    }

    const extraSource = document.getElementById("source-economic");
    if (selectedY === "life_exp") {
        extraSource.style.display = "inline"; // Show second source
    } else {
        extraSource.style.display = "none";   // Hide second source for CO2
    }
}
scatterPlayBtn.addEventListener("click", function () {
    if (scatterPlayTimer) {
        clearInterval(scatterPlayTimer);
        scatterPlayTimer = null;
        this.textContent = "Play";
    } else {
        this.textContent = "Stop";
        const minYear = parseInt(scatterSlider.min);
        const maxYear = parseInt(scatterSlider.max);
        scatterPlayTimer = setInterval(() => {
            let currentYear = parseInt(scatterSlider.value);
            let nextYear = currentYear + 1;
            if (nextYear > maxYear) nextYear = minYear;
            scatterSlider.value = nextYear;
            updateScatter();
        }, 1000);
    }
});

// Initialize line charts
const lineMargin = [50, 100, 100, 50];
const lineLife = new LinePlot("#line-chart-life", 1000, 300, lineMargin);
const lineUnemployment = new LinePlot(
    "#line-chart-unemployment",
    1000,
    300,
    lineMargin,
);
const lineGDP = new LinePlot("#line-chart-gdp", 1000, 300, lineMargin);
const linePower = new LinePlot("#line-chart-inflation", 1000, 300, lineMargin);
const lineCO2 = new LinePlot("#line-chart-co2", 1000, 300, lineMargin);

// Synchronize hover interactions across line charts
const syncGroup = [
    { instance: lineLife, color: "blue" },
    { instance: lineUnemployment, color: "red" },
    { instance: lineGDP, color: "green" },
    { instance: linePower, color: "purple" },
    { instance: lineCO2, color: "orange" },
];

syncGroup.forEach((source) => {
    source.instance.onHover = (year) => {
        syncGroup.forEach((target) => {
            if (year) {
                target.instance.showHoverLine(year, target.color);
            } else {
                target.instance.selectedYear = null;
                target.instance.hideHoverLine();
            }
        });
    };
});

// Update line charts for selected country
function updateLineCharts(countryName) {
    const countryData = cleanDb2.filter((d) => d.country === countryName);
    const db1Match = cleanDb1.filter((d) => d.country === countryName);

    lineLife
        .setTitle(`${countryName} - Life Expectancy`)
        .setLabels("Year", "Years")
        .render(countryData, "lifeExp", "blue");

    lineUnemployment
        .setTitle(`${countryName} - Unemployment Rate`)
        .setLabels("Year", "% of labor force")
        .render(countryData, "unemployment", "red");

    lineGDP
        .setTitle(`${countryName} - GDP per Capita`)
        .setLabels("Year", "GDP per Capita (USD)")
        .render(db1Match, "gdpPerCapita", "green");

    linePower
        .setTitle(`${countryName} - Electric Power Consumption`)
        .setLabels("Year", "kWh per capita")
        .render(countryData, "power", "purple");

    lineCO2
        .setTitle(`${countryName} - CO2 per Capita`)
        .setLabels("Year", "kg per capita")
        .render(db1Match, "co2PerCapita", "orange");
}

// Set up line chart search
const lineSearchInput = document.getElementById("line-country-search");
const lineSearchResults = document.getElementById("line-search-results");
const lineSearchClear = document.getElementById("line-search-clear");

// Show full list of countries or filter based on input
function showFullList() {
    const query = lineSearchInput.value.toLowerCase();
    lineSearchResults.innerHTML = "";

    if (lineSearchClear) {
        lineSearchClear.style.display = query.length > 0 ? "flex" : "none";
    }

    const matches =
        query.length === 0
            ? uniqueCountries
            : uniqueCountries.filter((c) => c.toLowerCase().startsWith(query));

    if (matches.length > 0) {
        lineSearchResults.style.display = "block";
        matches.forEach((name) => {
            const div = document.createElement("div");
            div.textContent = name;

            div.style.padding = "8px";
            div.style.cursor = "pointer";
            div.style.borderBottom = "1px solid #eee";

            div.onclick = () => {
                lineSearchInput.value = name;
                lineSearchResults.style.display = "none";

                if (lineSearchClear) lineSearchClear.style.display = "flex";

                updateLineCharts(name);
                updateMultiLineChart(name);
                updateElectricCo2MultiLineChart(name);
            };
            lineSearchResults.appendChild(div);
        });
    } else {
        lineSearchResults.style.display = "none";
    }
}

lineSearchInput.addEventListener("focus", showFullList);
lineSearchInput.addEventListener("input", showFullList);

if (lineSearchClear) {
    lineSearchClear.addEventListener("click", () => {
        lineSearchInput.value = "";
        lineSearchClear.style.display = "none";
        showFullList();
        lineSearchInput.focus();
    });
}

// Listener for closing the search dropdown 
document.addEventListener("click", (e) => {
    if (
      // If click is not in search section
        !lineSearchInput.contains(e.target) &&
        !lineSearchResults.contains(e.target) &&
        (!lineSearchClear || !lineSearchClear.contains(e.target))
    ) {
        // Close the dropdown
        lineSearchResults.style.display = "none";
    }
});

// For toggle button and the chart containers
const lineToggleButton = document.getElementById("line-view-toggle");
const singleLineWrapper = document.getElementById("single-line-wrapper");
const multiLineWrapper = document.getElementById("multi-line-wrapper");

// Set combined view to initial value that loads on screen
let showingCombinedView = true;

// Event listener for changing between combined and separate views
lineToggleButton.addEventListener("click", () => {
    showingCombinedView = !showingCombinedView;
    singleLineWrapper.style.display = showingCombinedView ? "none" : "flex";
    multiLineWrapper.style.display = showingCombinedView ? "flex" : "none";
    lineToggleButton.textContent = showingCombinedView
        ? "Show separate views"
        : "Show combined view";
});

// Initialize multi-line charts
const multiLineChart = new MultiLineChart("#line-chart-multi");
const electricCo2Chart = new MultiLineChart("#line-chart-electric-co2");

// Combine electric power from dataset 2 and CO2 data from dataset 1
// Merge the datasets using counter and year
const electricCo2Data = cleanDb2
    .map((d2) => {
        const match = cleanDb1.find(
            (d1) => d1.country === d2.country && d1.year === d2.year,
        );
        // Return an object with values from both of the datasets
        return {
            country: d2.country,
            year: d2.year,
            power: d2.power,
            co2PerCapita: match ? match.co2PerCapita : NaN,
        };
    }) // Remove rows with missing values
    .filter((d) => !isNaN(d.year) && (!isNaN(d.power) || !isNaN(d.co2PerCapita)));

// Update multi-line chart for social and economic metrics
function updateMultiLineChart(countryName) {
    // Create a merged dataset using the country and year key 
    const countryData = cleanDb2
        .map((d2) => {
            const match = cleanDb1.find(
                (d1) => d1.country === d2.country && d1.year === d2.year,
            );
            // return the object with the variables
            return {
                country: d2.country,
                year: d2.year,
                lifeExp: d2.lifeExp,
                unemployment: d2.unemployment,
                gdpPerCapita: match ? match.gdpPerCapita : NaN,
            };
        })
        // filter asked for data and invalid data
        .filter(
            (d) =>
                d.country === countryName &&
                (!isNaN(d.lifeExp) ||
                    !isNaN(d.unemployment) ||
                    !isNaN(d.gdpPerCapita)),
        );
    // plot the variables and colour them
    const seriesConfig = [
        { field: "lifeExp", label: "Life Expectancy", color: "blue" },
        { field: "unemployment", label: "Unemployment Rate", color: "red" },
        { field: "gdpPerCapita", label: "GDP per Capita", color: "green" },
    ];

    // title and label then render the chart
    multiLineChart
        .setTitle(`${countryName} - Social Metrics`)
        .setLabels("Year", "Normalised value")
        .render(countryData, seriesConfig, { normalise: true });
}


// Update multi-line chart for electric vs CO2
function updateElectricCo2MultiLineChart(countryName) {
    // Filter for chosen country
    const countryData = electricCo2Data.filter((d) => d.country === countryName);
    // Variables to show on chart and their colour
    const seriesConfig = [
        { field: "power", label: "Electric Power Consumption", color: "purple" },
        { field: "co2PerCapita", label: "CO2 per Capita", color: "orange" },
    ];
    // Render the chart and add title and labels to it
    electricCo2Chart
        .setTitle(`${countryName} - Electric vs CO2`)
        .setLabels("Year", "Normalised value")
        .render(countryData, seriesConfig, { normalise: true });
}

// Initialize stacked area chart
const stackedArea = new StackedAreaChart(
    "#stacked-area-chart",
    1100,
    440,
    [60, 260, 60, 80],
);
stackedArea.setCountries(allStackedCountries);

// Update area chart for selected country
function updateAreaChart(countryName) {
    const renewableData = combined_Db3Db4.filter((d) => d.country === countryName);
    const co2Data = cleanDb1.filter((d) => d.country === countryName);

    stackedArea
        .setTitle(`${countryName} — Renewable Energy Share vs CO₂ Emissions`)
        .setLabels(
            "Year",
            "Renewable Energy Share (%)",
            "Total CO₂ Emissions per year",
        )
        .render(renewableData, co2Data);
}

stackedArea.onCountrySelect = (countryName) => {
    updateAreaChart(countryName);
};
stackedArea.setupSearch();

// Set up event listeners
d3.select("#map-year-slider").on("input", updateMap);
d3.select("#scatter-slider").on("input", updateScatter);
d3.select("#y-axis-select").on("change", updateScatter);

// Slide navigation
// Track the index of the currently visible slide, init as 0
let currentSlide = 0;
// Select all HTML elements with the class "slide" and store them in a NodeList
const slides = document.querySelectorAll(".slide");
// Select the specific buttons and text elements used to control and display the slideshow state
const nextBtn = document.getElementById("next-btn");
const prevBtn = document.getElementById("prev-btn");
const slideNum = document.getElementById("slide-number");
// Function responsible for updating the UI whenever the slide changes.
function updateSlides() {
    // Loop through every slide element. 
    slides.forEach((slide, index) => {
        // If the slide's index matches the 'currentSlide', add the active class to make it visible.
        // If it doesn't match, remove the "active" class to hide it.
        slide.classList.toggle("active", index === currentSlide);
    });
    // Update the text element that shows progress
    slideNum.textContent = `${currentSlide + 1} / ${slides.length}`;
    // Disable the "Previous" button if we are on the very first slide (index 0).
    prevBtn.style.visibility = currentSlide === 0 ? "hidden" : "visible";
    nextBtn.style.visibility = currentSlide === slides.length - 1 ? "hidden" : "visible";
    // Scroll back to top, allow user start reading the new slide from the very beginning.
    window.scrollTo({ top: 0, behavior: 'smooth' });
}
// Listen for clicks on the "Next" button.
nextBtn.addEventListener("click", () => {
    if (currentSlide < slides.length - 1) {
        currentSlide++;
        updateSlides();
    }
});
// Listen for clicks on the "Previous" button.
prevBtn.addEventListener("click", () => {
    if (currentSlide > 0) {
        currentSlide--;
        updateSlides();
    }
});
// Listen for key presses anywhere on the page.
document.addEventListener("keydown", (e) => {
    if (e.key === "ArrowRight") nextBtn.click();
    if (e.key === "ArrowLeft") prevBtn.click();
});

// Initial render
const defaultCountry = "United Kingdom";

biviMap.setGlobalScales(cleanDb1);
updateMap();
updateScatter();
updateLineCharts(defaultCountry);
updateMultiLineChart(defaultCountry);
updateElectricCo2MultiLineChart(defaultCountry);
updateAreaChart(defaultCountry);
updateSlides();