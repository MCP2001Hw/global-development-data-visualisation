export default class LinePlot {
  width;
  height;
  margin;
  svg;
  chart;
  axisX;
  axisY;
  labelX;
  labelY;
  title;
  scaleX;
  scaleY;
  data;
  onHover;
  selectedYear = null;
  // Constructs the line chart by setting up the SVG canvas, axes, labels, title, and interactive elements like the hover line and tooltip.
  constructor(container, width, height, margin) {
      this.width = width;
      this.height = height;
      this.margin = margin;
      // Create the main SVG canvas for the chart
      this.svg = d3
          .select(container)
          .append("svg")
          .classed("viz lineplot", true)
          .attr("width", this.width)
          .attr("height", this.height);
      // Create the group to hold and position the horizontal X-axis
      this.axisX = this.svg
          .append("g")
          .attr(
              "transform",
              `translate(${this.margin[2]},${this.height - this.margin[1]})`,
          );
      // Create the group to hold and position the vertical Y-axis
      this.axisY = this.svg
          .append("g")
          .attr("transform", `translate(${this.margin[2]},${this.margin[0]})`);
      // Add the descriptive text label for the X-axis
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
      // Add the descriptive text label for the Y-axis
      this.labelY = this.svg
          .append("text")
          .attr("transform", `translate(${this.margin[2] - 50},${this.height / 2}) rotate(-90)`)
          .style("text-anchor", "middle")
          .style("font-family", "sans-serif")
          .style("font-size", "12px");
      // Add the main title text at the top of the chart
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
      // Create the main container for all data-driven visual elements
      this.chart = this.svg
          .append("g")
          .attr("transform", `translate(${this.margin[2]}, ${this.margin[0]})`);
      // Create the path element that draws the actual data line
      this.linePath = this.chart
          .append("path")
          .attr("fill", "none")
          .attr("stroke-width", 2.5);
      // Create a group to store the individual data point circles
      this.dotsGroup = this.chart.append("g");
      // Create the vertical guide line that appears during hover
      this.hoverLine = this.chart
          .append("line")
          .attr("stroke", "#999")
          .attr("stroke-width", 1)
          .style("display", "none")
          .style("pointer-events", "none");
      // Fallback hidden text to show if the dataset is empty
      this.noDataText = this.svg
          .append("text")
          .attr("transform", `translate(${this.width / 2}, ${this.height / 2})`)
          .style("text-anchor", "middle")
          .style("font-family", "sans-serif")
          .style("font-size", "24px")
          .style("font-weight", "bold")
          .style("fill", "#888")
          .text("No Data Available")
          .style("display", "none");
      // Create the floating information box for data details
      this.tooltip = d3
          .select("body")
          .append("div")
          .style("position", "absolute")
          .style("padding", "8px 12px")
          .style("background", "rgba(255, 255, 255, 0.95)")
          .style("border", "1px solid #333")
          .style("border-radius", "4px")
          .style("pointer-events", "none")
          .style("font-family", "sans-serif")
          .style("font-size", "13px")
          .style("box-shadow", "0 4px 6px rgba(0,0,0,0.1)")
          .style("display", "none")
          .style("z-index", 100);
      // Listen for background clicks to deselect the current year, hide the hover line, and hide the tooltip if someone clicks outside of a data point
      this.svg.on("click", (event) => {
          if (event.target.tagName !== "circle") {
              this.selectedYear = null;
              this.hideHoverLine();
              if (this.onHover) this.onHover(null);
          }
      });
  }
  // Sets up the mapping between data values and screen coordinates
  #updateScales() {
      // Calculate the available drawing space by subtracting margins from the total size
      const chartWidth = this.width - this.margin[2] - this.margin[3];
      const chartHeight = this.height - this.margin[0] - this.margin[1];
      // Map the fixed years (1980-2018) to the horizontal width of the chart
      this.scaleX = d3.scaleLinear().domain([1980, 2018]).range([0, chartWidth]);
      // Find the highest data value or use 100 as a default if no data exists
      const yMax = d3.max(this.data, (d) => d.yValue) || 100;
      // Find the lowest data value or use 0 as a default if no data exists
      const yMin = d3.min(this.data, (d) => d.yValue) || 0;
      // Calculate a 10% gap to keep data points from touching the top or bottom edges
      const padding = (yMax - yMin) * 0.1;
      // Map the data values to the vertical height, flipping the coordinates for SVG
      this.scaleY = d3
          .scaleLinear()
          .domain([Math.max(0, yMin - padding), yMax + padding])
          .range([chartHeight, 0])
          .nice();
  }
  // Updates the visual X and Y axes with transitions
  #updateAxes() {
      // Configure the bottom axis generator to show years as plain numbers without commas
      const axisGenX = d3.axisBottom(this.scaleX).tickFormat(d3.format("d"));
      // Configure the left axis generator based on the calculated vertical scale
      const axisGenY = d3.axisLeft(this.scaleY);
      // Smoothly animate the horizontal axis to its new position over 0.8 seconds
      this.axisX.transition().duration(800).call(axisGenX);
      // Smoothly animate the vertical axis to its new position over 0.8 seconds
      this.axisY.transition().duration(800).call(axisGenY);
  }
  // Manages the visibility of the vertical line, tooltip, and dot selection highlighting for a specific year.
  showHoverLine(year, color) {
      // Exit the function if no valid year is provided
      if (!year || isNaN(year)) return;
      // Calculate the horizontal pixel position based on the year
      const xPos = this.scaleX(year);
      // Determine the total height available for the vertical guide line
      const chartHeight = this.height - this.margin[0] - this.margin[1];
      // Update the vertical line's position and color, then make it visible
      this.hoverLine
          .attr("x1", xPos)
          .attr("x2", xPos)
          .attr("y1", 0)
          .attr("y2", chartHeight)
          .attr("stroke", color)
          .style("display", "block");
      // Search the dataset to find the specific record for the hovered year
      const dataPoint = this.data.find((d) => d.year === year);
      // Proceed only if a matching data point is found for the hovered year
      if (dataPoint) {
          // Get the chart's position on the screen to help place the tooltip correctly
          const svgCoords = this.svg.node().getBoundingClientRect();
          // Calculate the exact horizontal screen coordinate for the tooltip
          const dotX =
              window.scrollX +
              svgCoords.left +
              this.margin[2] +
              this.scaleX(dataPoint.year);
          // Calculate the exact vertical screen coordinate for the tooltip
          const dotY =
              window.scrollY +
              svgCoords.top +
              this.margin[0] +
              this.scaleY(dataPoint.yValue);
          // Update the tooltip content and move it next to the active data point
          this.tooltip
              .style("display", "block")
              .html(
                  `
              <strong>Year:</strong> ${dataPoint.year}<br>
              <strong>Value:</strong> ${dataPoint.yValue}
          `,
              )
              .style("left", dotX + 15 + "px")
              .style("top", dotY - 30 + "px");
          // Shrink all dots back to their original size and remove outlines
          this.dotsGroup
              .selectAll(".dot")
              .transition()
              .duration(100)
              .attr("r", 4)
              .attr("stroke", "none");
          // Find the specific dot for this year and make it larger with a dark border
          this.dotsGroup
              .selectAll(".dot")
              .filter((d) => d.year === year)
              .transition()
              .duration(100)
              .attr("r", 7)
              .attr("stroke", "#333")
              .attr("stroke-width", 2);
      }
  }
  // Hides UI elements if no selection exists, or persists the highlight if a year is currently selected
  hideHoverLine() {
        // Hide the vertical guide line from the chart
        this.hoverLine.style("display", "none");
        // Hide the information tooltip from the screen
        this.tooltip.style("display", "none");
        // Reset all data points to their default size
        this.dotsGroup
            .selectAll(".dot")
            .transition()
            .duration(100)
            .attr("r", 4)
            .attr("stroke", "none");
  }

  // Handles the D3 Data Join for the line path and the data circles.
  #updateLineAndDots(lineColor) {
      // Define how to draw the line by connecting X and Y coordinates
      const lineGenerator = d3
          .line()
          .x((d) => this.scaleX(d.year))
          .y((d) => this.scaleY(d.yValue));
      // Update the shape and color of the main data line with an animation
      this.linePath
          .datum(this.data)
          .transition()
          .duration(800)
          .attr("d", lineGenerator)
          .attr("stroke", lineColor);
      // Bind the new data to the circle elements in the chart
      const allDots = this.dotsGroup
        .selectAll(".dot")
        .data(this.data)
        .join(
            (enter) => enter.append("circle")
                .classed("dot", true)
                .attr("r", 4)
                .style("cursor", "pointer")
                .style("opacity", 0),
            (update) => update,
            (exit) => exit.remove()
        );
      // Animate all circles to their correct positions on the chart
      allDots
          .transition()
          .duration(800)
          .attr("cx", (d) => this.scaleX(d.year))
          .attr("cy", (d) => this.scaleY(d.yValue))
          .attr("fill", lineColor)
          .style("opacity", 1);
      // Add all mouse interactions and click behaviors to the circles
      allDots
          .on("mouseover", (_, d) => {
              if (this.selectedYear !== null) return;

              this.showHoverLine(d.year, lineColor);
              if (this.onHover) this.onHover(d.year);
          })
          .on("mouseout", () => {
              if (this.selectedYear !== null) return;

              this.hideHoverLine();
              if (this.onHover) this.onHover(null);
          })
          .on("click", (event, d) => {
              event.stopPropagation();
              if (this.selectedYear === d.year) {
                  this.selectedYear = null;
                  this.hideHoverLine();
                  if (this.onHover) this.onHover(null);
              } else {
                  this.selectedYear = d.year;
                  this.showHoverLine(d.year, lineColor);
                  if (this.onHover) this.onHover(d.year);
              }
          });
  }
  // Prepares the data and triggers the chart update process
  render(dataset, yField, lineColor = "steelblue") {
      // Convert raw data into numbers and remove any invalid entries
      this.data = dataset
          .map((d) => {
              return {
                  year: +d.year,
                  yValue: +d[yField],
              };
          })
          .filter((d) => !isNaN(d.yValue) && !isNaN(d.year));
      // If data exists, update the scales, line, and axes
      if (this.data.length > 0) {
          this.noDataText.style("display", "none");
          this.#updateScales();
          this.#updateLineAndDots(lineColor);
          this.#updateAxes();
      }
      // If no data exists, show the fallback text and clear the chart 
      else {
          this.noDataText.style("display", "block");
          this.linePath.transition().duration(800).attr("d", "");
          this.dotsGroup
              .selectAll(".dot")
              .transition()
              .duration(800)
              .style("opacity", 0)
              .remove();
      }
      return this;
  }
  // Set the text for both the horizontal and vertical axis labels
  setLabels(labelX = "", labelY = "") {
      // Update the X-axis label text
      this.labelX.text(labelX);
      // Update the Y-axis label text
      this.labelY.text(labelY);
      return this;
  }
  // Set the main title text displayed at the top of the chart
  setTitle(title = "") {
      // Update the title element with the provided text
      this.title.text(title);
      return this;
  }
}