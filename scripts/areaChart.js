export default class StackedAreaChart {
  
  constructor(
    container,
    width = 1100,
    height = 440,
    margin = [60, 300, 60, 80],
  ) {
    this.margin = {
      top: margin[0],
      right: margin[1],
      bottom: margin[2],
      left: margin[3],
    };
    this.width = width - this.margin.left - this.margin.right;
    this.height = height - this.margin.top - this.margin.bottom;

    this.countries = [];
    this.onCountrySelect = null;

    // Initialize SVG and groups for axes and areas
    this.svg = d3
      .select(container)
      .append("svg")
      .classed("viz stacked-area-chart", true)
      .attr("width", width)
      .attr("height", height);

    this.g = this.svg
      .append("g")
      .attr("transform", `translate(${this.margin.left},${this.margin.top})`);

    this.xScale = d3.scaleLinear().range([0, this.width]);
    this.yScale = d3.scaleLinear().range([this.height, 0]);
    this.y2Scale = d3.scaleLinear().range([this.height, 0]);

    this.xAxisG = this.g
      .append("g")
      .attr("transform", `translate(0,${this.height})`);

    this.yAxisG = this.g.append("g");

    this.y2AxisG = this.g
      .append("g")
      .attr("transform", `translate(${this.width},0)`);

    this.areaGroup = this.g.append("g");

    // Create clipping path to prevent overflow
    this.svg
      .append("defs")
      .append("clipPath")
      .attr("id", "stacked-area-clip")
      .append("rect")
      .attr("width", this.width)
      .attr("height", this.height);

    this.areaGroup.attr("clip-path", "url(#stacked-area-clip)");

    // Renewable energy area
    this.renewableArea = this.areaGroup
      .append("path")
      .attr("fill", "#27ae60")
      .attr("opacity", 0.78);

    // CO2 line with dashed style
    this.co2Line = this.areaGroup
      .append("path")
      .attr("fill", "none")
      .attr("stroke", "#e74c3c")
      .attr("stroke-width", 2.2)
      .attr("stroke-dasharray", "4 3");

    // Dots for CO2 data points
    this.co2Dots = this.areaGroup.append("g");

    // Title and axis labels
    this.title = this.svg
      .append("text")
      .attr("x", width / 2)
      .attr("y", 32)
      .attr("text-anchor", "middle")
      .style("font-size", "17px")
      .style("font-weight", "600")
      .style("fill", "#000");

    this.xLabel = this.svg
      .append("text")
      .attr("x", width / 2)
      .attr("y", height - 8)
      .attr("text-anchor", "middle")
      .style("font-size", "13px")
      .style("fill", "#000");

    this.yLabel = this.svg
      .append("text")
      .attr("transform", "rotate(-90)")
      .attr("x", -(this.height / 2) - this.margin.top + 15)
      .attr("y", 18)
      .attr("text-anchor", "middle")
      .style("font-size", "13px")
      .style("fill", "#000");

    this.y2Label = this.svg
      .append("text")
      .attr("transform", "rotate(90)")
      .attr("x", this.height / 2 + this.margin.top - 15)
      .attr("y", -(this.margin.left + this.width) - 55)
      .attr("text-anchor", "middle")
      .style("font-size", "13px")
      .style("fill", "#000");

    // Hover line and tooltip
    this.hoverLine = this.g
      .append("line")
      .attr("stroke", "#555")
      .attr("stroke-width", 1)
      .attr("stroke-dasharray", "4,3")
      .style("display", "none");

    this.tooltip = d3
      .select("body")
      .append("div")
      .style("position", "absolute")
      .style("padding", "8px 12px")
      .style("background", "rgba(255,255,255,0.96)")
      .style("border", "1px solid #555")
      .style("border-radius", "5px")
      .style("pointer-events", "none")
      .style("font-size", "13px")
      .style("box-shadow", "0 3px 10px rgba(0,0,0,0.14)")
      .style("display", "none");

    // Transparent overlay for capturing mouse events
    this.overlay = this.g
      .append("rect")
      .attr("width", this.width)
      .attr("height", this.height)
      .style("fill", "none")
      .style("pointer-events", "all");

    this.updateLegend();
  }

  // Setters for title, labels, and countries
  setTitle(title) {
    this.title.text(title);
    return this;
  }

  setLabels(
    x = "Year",
    y = "Renewable Energy Share (%)",
    y2 = "Total CO₂ emissions per year",
  ) {
    this.xLabel.text(x);
    this.yLabel.text(y);
    this.y2Label.text(y2);
    return this;
  }

  setCountries(countries) {
    this.countries = countries;
    return this;
  }

  // Set yp country search
  setupSearch(
    inputId = "stacked-country-search",
    resultsId = "stacked-search-results",
  ) {
    const input = document.getElementById(inputId);
    const results = document.getElementById(resultsId);

    if (!input || !results) return this;

    const showList = () => {
      const query = input.value.toLowerCase();
      results.innerHTML = "";

      const matches =
        query.length === 0
          ? this.countries
          : this.countries.filter((c) => c.toLowerCase().startsWith(query));

      if (matches.length > 0) {
        results.style.display = "block";
        matches.forEach((name) => {
          const div = document.createElement("div");
          div.textContent = name;
          div.style.padding = "8px";
          div.style.cursor = "pointer";
          div.onclick = () => {
            input.value = name;
            results.style.display = "none";
            if (typeof this.onCountrySelect === "function") {
              this.onCountrySelect(name);
            }
          };
          results.appendChild(div);
        });
      } else {
        results.style.display = "none";
      }
    };

    input.addEventListener("focus", showList);
    input.addEventListener("input", showList);

    document.addEventListener("click", (e) => {
      if (!input.contains(e.target) && !results.contains(e.target)) {
        results.style.display = "none";
      }
    });

    return this;
  }
  
  // Main render function to update the chart with new data
  render(renewableData, co2Data) {
    const years = d3.range(1980, 2019);
    const renMap = new Map(renewableData.map((d) => [d.year, d.renewable]));
    const co2Map = new Map(co2Data.map((d) => [d.year, d.co2]));

    this.data = years.map((year) => ({
      year,
      renewable: renMap.get(year) ?? NaN,
      co2: co2Map.get(year) ?? NaN,
    }));

    const hasData = this.data.some((d) => !isNaN(d.renewable) || !isNaN(d.co2));
    if (!hasData) {
      this.renewableArea.attr("d", "");
      this.co2Line.attr("d", "");
      this.co2Dots.selectAll("circle").remove();
      return this;
    }

    // Set x-axis domain to fixed range for consistency
    this.xScale.domain([1980, 2018]);

    // Dynamically set y-axis domains with headroom for better visualization
    const renewableValues = this.data
      .map((d) => d.renewable)
      .filter((v) => !isNaN(v));
    let maxRen = renewableValues.length ? d3.max(renewableValues) : 10;
    const headroomFactor = maxRen < 30 ? 2.5 : maxRen < 60 ? 1.6 : 1.3;
    const yMax = Math.max(40, maxRen * headroomFactor);
    this.yScale.domain([0, yMax]).nice();

    const co2Vals = this.data.map((d) => d.co2).filter((v) => !isNaN(v));
    const co2Max = co2Vals.length ? d3.max(co2Vals) : 10000;
    this.y2Scale.domain([0, co2Max * 1.12]).nice();

    this.xAxisG.call(d3.axisBottom(this.xScale).tickFormat(d3.format("d")));
    this.yAxisG.call(
      d3
        .axisLeft(this.yScale)
        .ticks(7)
        .tickFormat((d) => d + "%"),
    );
    this.y2AxisG.call(d3.axisRight(this.y2Scale).ticks(6));

    // Style axes for better aesthetics
    this.xAxisG
      .selectAll("path, line")
      .attr("stroke", "#555")
      .attr("stroke-width", 0.8);
    this.yAxisG
      .selectAll("path, line")
      .attr("stroke", "#555")
      .attr("stroke-width", 0.8);
    this.y2AxisG
      .selectAll("path, line")
      .attr("stroke", "#555")
      .attr("stroke-width", 0.8);

    this.xAxisG
      .selectAll("text")
      .style("fill", "#444")
      .style("font-size", "11px");
    this.yAxisG
      .selectAll("text")
      .style("fill", "#444")
      .style("font-size", "11px");
    this.y2AxisG
      .selectAll("text")
      .style("fill", "#444")
      .style("font-size", "11px");

    // Generate area path for renewable energy share
    const areaGen = d3
      .area()
      .x((d) => this.xScale(d.year))
      .y0(this.yScale(0))
      .y1((d) => this.yScale(isNaN(d.renewable) ? 0 : d.renewable))
      .curve(d3.curveCatmullRom.alpha(0.4));

    this.renewableArea.datum(this.data).attr("d", areaGen);

    const co2Filtered = this.data.filter((d) => !isNaN(d.co2));
    const lineGen = d3
      .line()
      .x((d) => this.xScale(d.year))
      .y((d) => this.y2Scale(d.co2))
      .curve(d3.curveCatmullRom.alpha(0.4));

    this.co2Line.datum(co2Filtered).attr("d", lineGen);

    this.co2Dots
      .selectAll("circle")
      .data(co2Filtered, (d) => d.year)
      .join("circle")
      .attr("r", 3.5)
      .attr("fill", "red")
      .attr("cx", (d) => this.xScale(d.year))
      .attr("cy", (d) => this.y2Scale(d.co2));

    this.overlay
      .on("mousemove", (event) => {
        const [mx] = d3.pointer(event);
        const year = Math.round(this.xScale.invert(mx));
        const d = this.data.find((r) => r.year === year);
        if (!d) return;

        const x = this.xScale(year);
        this.hoverLine
          .attr("x1", x)
          .attr("x2", x)
          .attr("y1", 0)
          .attr("y2", this.height)
          .style("display", null);

        let tip = `<strong>Year: ${year}</strong><br>`;
        tip += `Renewable share: ${isNaN(d.renewable) ? "–" : d.renewable.toFixed(1) + "%"}<br>`;
        tip += `CO₂ emissions: ${isNaN(d.co2) ? "–" : d3.format(",.0f")(d.co2)} kt`;

        this.tooltip
          .style("display", "block")
          .html(tip)
          .style("left", event.pageX + 14 + "px")
          .style("top", event.pageY - 36 + "px");
      })
      .on("mouseleave", () => {
        this.hoverLine.style("display", "none");
        this.tooltip.style("display", "none");
      });

    return this;
  }

  // Create a custom legend for the chart
  updateLegend() {
    const legendData = [
      { label: "Renewable energy share", color: "green" },
      { label: "Total CO₂ emissions", color: "red", isLine: true },
    ];

    const legend = this.svg.selectAll(".legend-group").data(legendData);

    const legendEnter = legend
      .enter()
      .append("g")
      .attr("class", "legend-group");

    legendEnter
      .append("rect")
      .attr("width", 14)
      .attr("height", 14)
      .attr("rx", 2);

    legendEnter
      .append("text")
      .attr("x", 20)
      .attr("y", 11)
      .style("font-size", "13px")
      .style("fill", "#333");

    const merged = legendEnter.merge(legend);

    merged.attr(
      "transform",
      (d, i) =>
        `translate(${this.width + this.margin.left + 55}, ${this.margin.top + i * 24})`,
    );

    merged
      .select("rect")
      .attr("fill", (d) => d.color)
      .attr("opacity", (d) => (d.isLine ? 0 : 0.8));

    merged.select("text").text((d) => d.label);

    merged
      .filter((d) => d.isLine)
      .append("line")
      .attr("x1", 0)
      .attr("x2", 14)
      .attr("y1", 7)
      .attr("y2", 7)
      .attr("stroke", (d) => d.color)
      .attr("stroke-width", 2.2)
      .attr("stroke-dasharray", "4 3");

    legend.exit().remove();
  }
}
