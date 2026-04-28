export default class BivariateMap {
  width;
  height;
  svg;
  mapGroup;
  pointGroup;
  projection;
  pathGen;
  regions;
  lookup = {};
  gdpBreaks = [];
  co2Breaks = [];

  // 5x5 bivariate color scheme (CO2 on rows, GDP on columns)
  colors = [
    ["#e8e8e8", "#cce2d8", "#acdbc9", "#7dcfba", "#5ac8c8"],
    ["#ddd0e2", "#c0c5d8", "#a0bccb", "#78b0be", "#4da8b4"],
    ["#cc9fc8", "#b09bbf", "#9094b2", "#6e8ba4", "#4a7f96"],
    ["#c070b4", "#a46ca8", "#866199", "#66588a", "#3b4994"],
    ["#be64ac", "#9f4f9c", "#7f3a8b", "#5e277a", "#3b1060"],
  ];

  constructor(container, width, height) {
    // Initialize SVG and groups for map and legend
    this.width = width;
    this.height = height;
    this.selectedCountries = new Set();
    this.svg = d3
      .select(container)
      .append("svg")
      .classed("viz bivariate-map", true)
      .attr("viewBox", `0 0 ${width} ${height - 220}`);

    // Title
    this.svg
      .append("text")
      .attr("x", width / 2)
      .attr("y", 40)
      .attr("text-anchor", "middle")
      .style("font-size", "36px")
      .style("font-weight", "bold")
      .style("font-family", "sans-serif")
      .text("CO2, GDP of each country by year");

    // Groups for map and legend
    this.mapGroup = this.svg.append("g").attr("transform", "translate(0, 50)");
    this.pointGroup = this.svg.append("g");

    // Tooltip setup
    this.tooltip = d3
      .select("body")
      .append("div")
      .style("position", "absolute")
      .style("padding", "8px")
      .style("background", "white")
      .style("border", "1px solid black")
      .style("border-radius", "4px")
      .style("display", "none")
      .style("pointer-events", "none")
      .style("font-family", "sans-serif");
  }

  // Load GeoJSON and set up map projection
  baseMap(geojson) {
    this.regions = geojson;
    this.projection = d3
      .geoNaturalEarth1()
      .fitSize([this.width, this.height - 300], this.regions);
    this.pathGen = d3.geoPath().projection(this.projection);
    return this;
  }

  // Compute global breaks for GDP and CO2 based on the full dataset
  setGlobalScales(fullDataset) {
    // Extract all GDP and CO2 values, filtering out any non-numeric entries
    const allGdp = fullDataset.map((d) => d.gdp).filter((v) => !isNaN(v));
    const allCo2 = fullDataset.map((d) => d.co2).filter((v) => !isNaN(v));

    this.gdpBreaks = this.#getBreaks(allGdp);
    this.co2Breaks = this.#getBreaks(allCo2);
    return this;
  }

  // Filter dataset for the selected year and create a lookup for country data
  setData(dataset, year) {
    const filtered = dataset.filter((d) => d.year === year);

    // Reset lookup for this year
    this.lookup = {};

    // Create lookup with pre-computed colors based on bins
    if (filtered.length > 0) {
      this.lookup = Object.fromEntries(
        filtered.map((d) => {
          const gdpBin = this.#getBin(d.gdp, this.gdpBreaks);
          const co2Bin = this.#getBin(d.co2, this.co2Breaks);
          return [d.country, { ...d, color: this.colors[co2Bin][gdpBin] }];
        }),
      );
    }
    return this;
  }

  // Render the map with countries colored by their bivariate category and set up interactivity
  render() {
    const self = this;
    // Join GeoJSON data to path elements and set up interactions for tooltip and selection
    const countries = this.mapGroup
      .selectAll("path.country")
      .data(this.regions.features)
      .join("path")
      .classed("country", true)
      .attr("d", this.pathGen)
      // Interaction handlers for tooltip and selection
      .on("mouseover", function (event, d) {
        d3.select(this).raise().attr("stroke-width", 1.5);
        const data = self.lookup[d.properties.name];
        self.tooltip.style("display", "block").html(
          // Show country name and data if available, otherwise indicate no data
          data
            ? `<strong>${data.country}</strong><br>GDP: $${d3.format(",.0f")(data.gdp)}<br>CO2: ${data.co2.toFixed(2)}`
            : `<strong>${d.properties.name}</strong><br><span style="color:red">No data</span>`,
        );
      })

      // Update tooltip position on mouse move
      .on("mousemove", (event) => {
        this.tooltip
          .style("left", event.pageX + 15 + "px")
          .style("top", event.pageY - 15 + "px");
      })

      // Click to toggle country selection
      .on("mouseout", function () {
        d3.select(this).attr(
          "stroke-width",
          // If no countries are selected, keep all strokes thin. Otherwise, only highlight selected countries.
          self.selectedCountries.has(d3.select(this).datum().properties.name)
            ? 1
            : 0.2,
        );
        self.tooltip.style("display", "none");
      });

    // Initial fill and stroke based on data and selection
    countries
      .transition("map-update")
      .duration(600)
      // Set fill color based on the pre-computed color, or default to light gray if no data
      .attr("fill", (d) => this.lookup[d.properties.name]?.color ?? "lightGray")
      // Set opacity and stroke based on selection state
      .attr("opacity", (d) => {
        if (this.selectedCountries.size === 0) return 1;
        return this.selectedCountries.has(d.properties.name) ? 1 : 0.1;
      })
      // Stroke countries with a border if they are selected, otherwise use a thin stroke or none
      .attr("stroke", (d) =>
        this.selectedCountries.size > 0 &&
        this.selectedCountries.has(d.properties.name)
          ? "#000"
          : "yellow",
      )
      // Set stroke width to highlight selected countries, or thin for unselected or none if no selection
      .attr("stroke-width", (d) =>
        this.selectedCountries.size > 0 &&
        this.selectedCountries.has(d.properties.name)
          ? 1
          : 0.2,
      );

    this.#renderLegend();
    return this;
  }

  // Re-render the map to reflect any changes in selection or data
  refreshVisuals() {
    this.render();
  }

  //HeatMap
  #renderLegend() {
    const size = 18;
    const xPos = this.width - 150;
    const yPos = this.height - 300;

    // Clear previous legend
    this.pointGroup.selectAll("*").remove();

    // Heatmap squares
    const g = this.pointGroup
      .append("g")
      .attr("transform", `translate(${xPos},${yPos}) rotate(-45)`);

    // Draw 5x5 grid of colored squares based on the bivariate color scheme
    this.colors.forEach((row, i) => {
      row.forEach((color, j) => {
        g.append("rect")
          .attr("x", j * size)
          .attr("y", (4 - i) * size)
          .attr("width", size)
          .attr("height", size)
          .attr("fill", color)
          .attr("stroke", "white")
          .attr("stroke-width", 0.5);
      });
    });

    // Legend Labels
    const labelGroup = this.pointGroup
      .append("g")
      .style("font-family", "sans-serif")
      .style("font-size", "14px");

    // GDP Label
    labelGroup
      .append("text")
      .attr("x", xPos + 75)
      .attr("y", yPos + 75)
      .attr("text-anchor", "middle")
      .text("GDP -->");

    // CO2 Label
    labelGroup
      .append("text")
      .attr("transform", `translate(${xPos - 5}, ${yPos - 7}) rotate(-90)`)
      .attr("text-anchor", "middle")
      .text("CO2 -->");

    // High/Low Markers at the tips
    labelGroup
      .append("g")
      .style("font-weight", "normal")
      .style("fill", "darkGray")
      .selectAll("text")
      .data([
        { t: "High", x: xPos + 120, y: yPos + 20 }, // Right
        { t: "Low", x: xPos + 20, y: yPos + 60 }, // Left
        { t: "High", x: xPos + 30, y: yPos - 60 }, // Top
      ])
      .join("text")
      .attr("x", (d) => d.x)
      .attr("y", (d) => d.y)
      .text((d) => d.t);
  }

  // Get quantile breaks for values
  #getBreaks(values) {
    // Sort values and compute quantiles at 20%, 40%, 60%, and 80% to create 5 bins
    const sorted = [...values].sort(d3.ascending);
    return [0.2, 0.4, 0.6, 0.8].map((q) => d3.quantile(sorted, q));
  }

  // Get bin index for value
  #getBin(value, breaks) {
    let bin = 0;
    while (bin < breaks.length && value > breaks[bin]) bin++;
    return bin;
  }

  // Set up country search functionality
  setupSearch() {
    const searchInput = document.getElementById("map-country-search");
    const resultsContainer = document.getElementById("search-results");
    const selectedContainer = document.getElementById(
      "map-selected-countries-list",
    );
    const self = this;

    // Prevent multiple listeners if setupSearch is called multiple times
    if (searchInput.dataset.hasListener) return this;
    searchInput.dataset.hasListener = "true";

    // Render selected country tags with remove buttons
    const renderTags = () => {
      selectedContainer.innerHTML = "";
      this.selectedCountries.forEach((name) => {
        const tag = document.createElement("span");
        tag.style = `
                    background: #eee; 
                    padding: 2px 8px; 
                    border-radius: 12px; 
                    font-size: 12px; 
                    border: 1px solid #ccc; 
                    margin-right: 5px;
                    display: inline-flex; 
                    align-items: center; 
                    cursor: default;
                    font-family: sans-serif;
                `;
        // Add a remove button to each tag
        tag.innerHTML = `
                    ${name} 
                    <b style="cursor:pointer; margin-left:6px; color:#888; font-size:14px;">×</b>
                `;
        // Click handler for the remove button
        tag.querySelector("b").onclick = (e) => {
          e.stopPropagation();
          this.selectedCountries.delete(name);
          this.refreshVisuals();
          renderTags();
          updateList();
        };

        selectedContainer.appendChild(tag);
      });
    };

    // Update the dropdown list based on the search query and current selection
    const updateList = () => {
      const query = searchInput.value.toLowerCase();
      resultsContainer.innerHTML = "";

      // Filter regions based on the search query and exclude already selected countries
      const matches = this.regions.features
        .map((f) => f.properties.name)
        .filter(
          (name) =>
            name.toLowerCase().includes(query) &&
            !this.selectedCountries.has(name),
        )
        .sort();

      // Display matching results in the dropdown
      if (matches.length > 0) {
        resultsContainer.style.display = "block";
        matches.forEach((name) => {
          const div = document.createElement("div");
          div.textContent = name;
          div.style =
            "padding:8px; cursor:pointer; border-bottom:1px solid #eee; background: white;";

          // Hover effect for dropdown items
          div.onmouseover = () => (div.style.background = "#f0f0f0");
          div.onmouseout = () => (div.style.background = "white");

          // Click handler to select a country from the dropdown
          div.onclick = () => {
            this.selectedCountries.add(name);
            searchInput.value = "";
            renderTags();
            this.refreshVisuals();
            updateList();
            searchInput.focus();
          };
          resultsContainer.appendChild(div);
        });
      } else {
        resultsContainer.style.display = "none";
      }
    };

    // Event listeners for search input and outside clicks to manage dropdown visibility
    searchInput.addEventListener("input", updateList);
    searchInput.addEventListener("focus", () => {
      updateList();
    });

    // Hide results when clicking outside the search container
    document.addEventListener("click", (e) => {
      if (!e.target.closest("#map-search-container")) {
        resultsContainer.style.display = "none";
      }
    });

    return this;
  }

  // Refresh map based on selected countries
  refreshVisuals() {
    const self = this;
    const countries = this.mapGroup.selectAll("path.country");

    // If no countries are selected, show all with default styling
    if (this.selectedCountries.size === 0) {
      countries
        .transition()
        .duration(500)
        .attr("opacity", 1)
        .attr("stroke", "yellow")
        .attr("stroke-width", 0.2);
    } else {
      countries
        .transition()
        .duration(500)
        .attr("opacity", (d) =>
          this.selectedCountries.has(d.properties.name) ? 1 : 0.1,
        )
        .attr("stroke", (d) =>
          this.selectedCountries.has(d.properties.name) ? "yellow" : "none",
        )
        .attr("stroke-width", (d) =>
          this.selectedCountries.has(d.properties.name) ? 1 : 0.2,
        );

      countries
        .filter((d) => this.selectedCountries.has(d.properties.name))
        .raise();
    }
  }

  // Highlight country and show tooltip
  highlightCountryByName(name) {
    const self = this;
    const feature = this.regions.features.find(
      (f) => f.properties.name === name,
    );

    const path = this.mapGroup
      .selectAll("path.country")
      .filter((d) => d.properties.name === name);

    if (path.empty()) return;

    this.mapGroup
      .selectAll("path.country")
      .attr("stroke", "white")
      .attr("stroke-width", 0.2);

    path
      .raise()
      .transition()
      .duration(200)
      .attr("stroke", "yellow")
      .attr("stroke-width", 2);

    const bounds = path.node().getBoundingClientRect();
    const data = this.lookup[name];

    this.tooltip
      .style("display", "block")
      .style("left", window.scrollX + bounds.left + bounds.width / 2 + "px")
      .style("top", window.scrollY + bounds.top + "px")
      .html(
        data
          ? `<strong>${data.country}</strong><br>GDP: $${d3.format(",.0f")(data.gdp)}<br>CO2: ${data.co2.toFixed(2)}`
          : `<strong>${name}</strong><br><span style="color:red">No data</span>`,
      );
  }
}
