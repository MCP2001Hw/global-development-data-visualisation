export default class ScatterPlot {
  width;
  height;
  margin;
  svg;
  chart;
  dots;
  axisX;
  axisY;
  labelX;
  labelY;
  title;
  scaleX;
  scaleY;
  data;

  constructor(container, width, height, margin) {
    // Initialize SVG and chart elements
    this.width = width;
    this.height = height;
    this.margin = margin;

    this.svg = d3
      .select(container)
      .append("svg")
      .classed("viz scatterplot", true)
      .attr("width", this.width)
      .attr("height", this.height);
    // Create X axis group
    this.axisX = this.svg
      .append("g")
      .attr(
        "transform",
        `translate(${this.margin[2]},${this.height - this.margin[1]})`,
      );
    // Create Y axis group
    this.axisY = this.svg
      .append("g")
      .attr("transform", `translate(${this.margin[2]},${this.margin[0]})`);

    // Add axis labels
    this.labelX = this.svg
      .append("text")
      .attr(
        "transform",
        `translate(${this.width / 2 + this.margin[2] / 2},${this.height})`,
      )
      .style("text-anchor", "middle")
      .attr("dy", -5)
      .style("font-family", "sans-serif")
      .style("font-size", "12px");
    // Y axis label rotated vertically
    this.labelY = this.svg
      .append("text")
      .attr("transform", `translate(15,${this.height / 2}) rotate(-90)`)
      .style("text-anchor", "middle")
      .style("font-family", "sans-serif")
      .style("font-size", "12px");

    this.title = this.svg
      .append("text")
      .classed("title", true)
      .attr(
        "transform",
        `translate(${this.width / 2 + this.margin[2] / 2},${this.margin[0]})`,
      )
      .style("text-anchor", "middle")
      .style("font-family", "sans-serif")
      .style("font-weight", "bold")
      .attr("dy", "-15px");

    this.chart = this.svg
      .append("g")
      .attr("transform", `translate(${this.margin[2]}, ${this.margin[0]})`);

    this.dots = this.chart.selectAll("path.dot");

    // Create tooltip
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

    this.selectedCountries = new Set();
    this.setupSearch();
  }

  // Update dots with data and color
  #updateDots(dotColor) {
    const self = this;
    this.dots = this.chart
      .selectAll("path.dot")
      .data(this.data, (d) => d.country)
      // Handle entering dots
      .join(
        (enter) =>
          enter
            .append("path")
            .classed("dot", true)
            .attr("d", d3.symbol().type(d3.symbolDiamond2).size(64))
            .attr("opacity", 0)
            // Position new dots based on GDP and Y value
            .attr(
              "transform",
              (d) =>
                `translate(${this.scaleX(d.gdp)},${this.scaleY(d.yValue)})`,
            ),
        (exit) => exit.transition().duration(500).attr("opacity", 0).remove(),
      );

    const t = this.dots
      .transition()
      .duration(800)
      .attr("fill", dotColor)
      // Update position of all dots based on current scales
      .attr(
        "transform",
        (d) => `translate(${this.scaleX(d.gdp)},${this.scaleY(d.yValue)})`,
      );
    t.end()
    .then(() => this.refreshVisuals())
    .catch(() => {
    });

    this.dots
      // Add interactivity for tooltip and highlighting
      .on("mouseover", function (event, d) {
        if (
          self.selectedCountries.size > 0 &&
          !self.selectedCountries.has(d.country)
        )
          return;

        d3.select(this)
          .attr("opacity", 1)
          .attr("stroke", "#000")
          .attr("stroke-width", 2);

        const yLabel =
          d3.select("#y-axis-select").property("value") === "co2"
            ? "CO2/Capita"
            : "Life Exp.";
        const yUnit =
          d3.select("#y-axis-select").property("value") === "co2"
            ? "kg"
            : "yrs";

        const formatValue = d3.format(".3r");

        self.tooltip.style("display", "block").html(`
                        <strong>${d.country}</strong><hr style="margin:5px 0">
                        GDP/Capita: $${d3.format(",.0f")(d.gdp)}<br>
                        ${yLabel}: ${formatValue(d.yValue)} ${yUnit}
                    `);
      })
      // Move tooltip with mouse
      .on("mousemove", (event) => {
        self.tooltip
          .style("left", event.pageX + 15 + "px")
          .style("top", event.pageY - 28 + "px");
      })
      // Reset dot style and hide tooltip on mouseout
      .on("mouseout", function (event, d) {
        const isSelected = self.selectedCountries.has(d.country);
        const filterActive = self.selectedCountries.size > 0;
        const targetOpacity = filterActive ? (isSelected ? 1 : 0.05) : 0.7;
        const targetStroke = filterActive && isSelected ? "#000" : "none";

        d3.select(this)
          .attr("opacity", targetOpacity)
          .attr("stroke", targetStroke);

        self.tooltip.style("display", "none");
      });
  }

  // Update scales based on data
  #updateScales() {
    const chartWidth = this.width - this.margin[2] - this.margin[3];
    const chartHeight = this.height - this.margin[0] - this.margin[1];

    const xExtent = d3.extent(this.data, (d) => d.gdp);
    const yExtent = d3.extent(this.data, (d) => d.yValue);

    this.scaleX = d3
      .scaleLog()
      .domain([xExtent[0] || 1, xExtent[1] || 100000])
      .range([0, chartWidth])
      .nice();

    if (yExtent[1] < 1) {
      this.scaleY = d3
        .scaleLog()
        .domain([yExtent[0] || 0.0001, yExtent[1] || 1])
        .range([chartHeight, 0])
        .nice();
    } else {
      this.scaleY = d3
        .scaleLinear()
        .domain([0, yExtent[1] || 100])
        .range([chartHeight, 0])
        .nice();
    }
  }

  // Update axes
  #updateAxes() {
    const axisGenX = d3.axisBottom(this.scaleX).ticks(5, "~s");

    let axisGenY;
    if (this.scaleY.base) {
      axisGenY = d3.axisLeft(this.scaleY).ticks(5, "~g");
    } else {
      axisGenY = d3.axisLeft(this.scaleY).ticks(10);
    }

    this.axisX.transition().duration(800).call(axisGenX);
    this.axisY.transition().duration(800).call(axisGenY);
  }

  // Render scatter plot with data
  render(dataset, yField, dotColor = "purple") {
    this.data = dataset
      .map((d) => ({
        country: d.country,
        gdp: d.gdp,
        yValue: d[yField],
      }))
      .filter((d) => d.gdp > 0 && d.yValue > 0 && !isNaN(d.yValue));

    if (this.data.length > 0) {
      this.#updateScales();
      this.#updateAxes();
      this.#updateDots(dotColor);
    }
    return this;
  }

  // Set axis labels
  setLabels(labelX = "", labelY = "") {
    this.labelX.text(labelX);
    this.labelY.text(labelY);
    return this;
  }

  // Set chart title
  setTitle(title = "") {
    this.title.text(title);
    return this;
  }

  // Set up country search
  setupSearch() {
    const searchInput = document.getElementById("scatter-country-search");
    const resultsContainer = document.getElementById("scatter-search-results");
    const selectedContainer = document.getElementById(
      "selected-countries-list",
    );

    // Prevent multiple listeners
    if (searchInput.dataset.hasListener) return this;
    searchInput.dataset.hasListener = "true";

    // Render selected country tags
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
                    display: flex; 
                    align-items: center; 
                    white-space: nowrap;
                    cursor: default;
                `;

        tag.innerHTML = `
                    ${name} 
                    <b style="cursor:pointer; margin-left:6px; color:#888; font-size:14px;">×</b>
                `;

        // Click handler to remove country from selection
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

    // Update search results based on input and current selection
    const updateList = () => {
      const query = searchInput.value.toLowerCase();
      resultsContainer.innerHTML = "";

      // Get unique country names that match the query and not selected
      const matches = [...new Set(this.data.map((d) => d.country))]
        .filter(
          (name) =>
            name.toLowerCase().includes(query) &&
            !this.selectedCountries.has(name),
        )
        .sort();

      // Show results if there are matches, otherwise hide the container
      if (matches.length > 0) {
        resultsContainer.style.display = "block";
        matches.forEach((name, index) => {
          const div = document.createElement("div");
          div.textContent = name;
          div.className = "search-item";
          div.style =
            "padding:8px; cursor:pointer; border-bottom:1px solid #eee;";

          // Hover effect for dropdown items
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

    // Show results when input is focused
    searchInput.addEventListener("focus", updateList);

    // Update results on input change
    searchInput.addEventListener("input", updateList);

    // Handle Enter key to select the first result
    searchInput.addEventListener("keydown", (e) => {
      // Only handle Enter key when results are visible
      if (e.key === "Enter") {
        const firstResult = resultsContainer.querySelector("div");
        if (firstResult) {
          firstResult.click();
        }
      }
    });

    // Hide results when clicking outside the search container
    document.addEventListener("click", (e) => {
      if (!e.target.closest("#scatter-search-container")) {
        resultsContainer.style.display = "none";
      }
    });

    return this;
  }

  // Refresh visuals based on selection
  refreshVisuals() {
    const dots = this.chart.selectAll("path.dot");

    if (this.selectedCountries.size === 0) {
      dots
        .transition()
        .duration(500)
        .attr("opacity", 0.7)
        .attr("stroke", "none");
    } else {
      dots
        .transition()
        .duration(500)
        .attr("opacity", (d) =>
          this.selectedCountries.has(d.country) ? 1 : 0.05,
        )
        .attr("stroke", (d) =>
          this.selectedCountries.has(d.country) ? "#000" : "none",
        )
        .attr("stroke-width", 2);
      dots.filter((d) => this.selectedCountries.has(d.country)).raise();
    }
  }

  // Highlight country and show tooltip
  highlightCountry(name) {
    this.chart
      .selectAll("path.dot")
      .attr("stroke", "none")
      .attr("opacity", 0.3);

    const target = this.chart
      .selectAll("path.dot")
      .filter((d) => d.country === name);

    if (!target.empty()) {
      target
        .raise()
        .transition()
        .duration(500)
        .attr("opacity", 1)
        .attr("stroke", "#000")
        .attr("stroke-width", 3);

      const d = target.datum();
      const bounds = target.node().getBoundingClientRect();

      const isCO2 = d3.select("#y-axis-select").property("value") === "co2";
      const label = isCO2 ? "CO2/capita" : "Life Expectancy";
      const unit = isCO2 ? "kg" : "yrs";
      const formatValue = d3.format(".3r");

      this.tooltip
        .style("display", "block")
        .style("left", window.scrollX + bounds.left + 15 + "px")
        .style("top", window.scrollY + bounds.top - 28 + "px").html(`
                    <strong>${d.country}</strong><hr style="margin:5px 0">
                    GDP/capita: $${d3.format(",.0f")(d.gdp)}<br>
                    ${label}: ${formatValue(d.yValue)} ${unit}
                `);
    }
  }
}