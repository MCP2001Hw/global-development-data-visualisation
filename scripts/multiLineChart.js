export default class MultiLineChart {

  // Define constructor for target container, chart margins and actual drawing area
  constructor(container) {
    this.container = container;
    this.margin = { top: 60, right: 300, bottom: 50, left: 60 };
    this.width = 1050 - this.margin.left - this.margin.right;
    this.height = 400 - this.margin.top - this.margin.bottom;

    // Create svg element and add css class
    this.svg = d3
      .select(container)
      .append("svg")
      .classed("viz", true)
      .attr("width", this.width + this.margin.left + this.margin.right)
      .attr("height", this.height + this.margin.top + this.margin.bottom);
    
    // Create grouped chart area inside margins
    this.g = this.svg
      .append("g")
      .attr("transform", `translate(${this.margin.left},${this.margin.top})`);

    // Initialise scales for year and normalised values
    this.xScale = d3.scaleTime().range([0, this.width]);
    this.yScale = d3.scaleLinear().range([this.height, 0]);
    // Create xaxis group at the bottom of the chart
    this.xAxisG = this.g
      .append("g")
      .attr("transform", `translate(0,${this.height})`);
    // Create group for yaxis
    this.yAxisG = this.g.append("g");

    // Add a chart title
    this.title = this.svg
      .append("text")
      .attr("x", this.width / 2 + this.margin.left)
      .attr("y", 25)
      .attr("text-anchor", "middle")
      .style("font-size", "18px");
    
    // Add an x-axis label
    this.xLabel = this.svg
      .append("text")
      .attr("x", this.width / 2 + this.margin.left)
      .attr("y", this.height + this.margin.top + 40)
      .attr("text-anchor", "middle");

    // Add a y-axis label
    this.yLabel = this.svg
      .append("text")
      .attr("transform", "rotate(-90)")
      .attr("x", -(this.height / 2) - this.margin.top)
      .attr("y", 15)
      .attr("text-anchor", "middle");

    // Create a tooltip for showing the values of points
    this.tooltip = d3
      .select("body")
      .append("div")
      .style("position", "absolute")
      .style("background", "#fff")
      .style("border", "1px solid #ccc")
      .style("padding", "5px")
      .style("display", "none");
  }

  // Update the chart title (has to be dynamic as country changes)
  setTitle(title) {
    this.title.text(title);
    return this;
  }

    // Update axis labels (has to be dynamic as country changes)
  setLabels(x, y) {
    this.xLabel.text(x);
    this.yLabel.text(y);
    return this;
  }


  render(dataset, seriesConfig, options = { normalise: true }) {

    // If the dataset if empty or undefined stop the render
    if (!dataset || dataset.length === 0) return;

    // Makes sure years are changed to date objects
    dataset = dataset
      .filter((d) => d.year)
      .map((d) => ({
        ...d,
        year: new Date(+d.year, 0, 1),
      }));

    // Set the x scake domain from earliest year to most recent year  
    this.xScale.domain(d3.extent(dataset, (d) => d.year));

    // Create the chart series from config
    const series = seriesConfig.map((cfg) => {
      let values = dataset
        .map((d) => ({
          date: d.year,
          value: +d[cfg.field],
        }))
        .filter((d) => !isNaN(d.value));
      
      // If normalisation -> rescale values to range
      if (options.normalise) {
        const min = d3.min(values, (d) => d.value);
        const max = d3.max(values, (d) => d.value);
        values = values.map((v) => ({
          ...v,
          value: (v.value - min) / (max - min),
        }));
      }

      // Returns full series with the processed values
      return {
        ...cfg,
        values,
      };
    });

    // Flatten values and render axes
    const allValues = series.flatMap((s) => s.values.map((v) => v.value));
    this.yScale.domain([d3.min(allValues), d3.max(allValues)]);
    this.xAxisG.call(d3.axisBottom(this.xScale));
    this.yAxisG.call(d3.axisLeft(this.yScale));

    // Map each point to screen
    const line = d3
      .line()
      .x((d) => this.xScale(d.date))
      .y((d) => this.yScale(d.value));

    // Assign each series to group
    const lineGroups = this.g
      .selectAll(".line-group")
      .data(series, (d) => d.field);

    // Create any missing groups  
    const lineGroupsEnter = lineGroups
      .enter()
      .append("g")
      .attr("class", "line-group");

    // Add path for line
    lineGroupsEnter.append("path").attr("class", "line");

    // Merge groups
    const merged = lineGroupsEnter.merge(lineGroups);

    // Updates line paths
    merged
      .select(".line")
      .attr("fill", "none")
      .attr("stroke", (d) => d.color)
      .attr("stroke-width", 2)
      .attr("d", (d) => line(d.values));

    // Bind point data for circles on each of the lines
    const circles = merged.selectAll("circle").data((d) => d.values);

    // Update and draw circles
    circles
      .enter()
      .append("circle")
      .attr("r", 3)
      .merge(circles)
      .attr("cx", (d) => this.xScale(d.date))
      .attr("cy", (d) => this.yScale(d.value))
      // Tooltip configs
      .on("mouseover", (event, d) => {
        this.tooltip.style("display", "block").html(`${d.value.toFixed(2)}`);
      })
      .on("mousemove", (event) => {
        this.tooltip
          .style("left", event.pageX + 5 + "px")
          .style("top", event.pageY - 20 + "px");
      })
      .on("mouseout", () => {
        this.tooltip.style("display", "none");
      });

      // Remove any unused circles and series groups that aren't required
    circles.exit().remove();
    lineGroups.exit().remove();

    // Create legend entries
    const legend = this.svg.selectAll(".legend").data(series);
    const legendEnter = legend.enter().append("g").attr("class", "legend");

    // Add rectangle and text labels
    legendEnter.append("rect").attr("width", 12).attr("height", 12);
    legendEnter.append("text").attr("x", 18).attr("y", 10);
    const legendMerged = legendEnter.merge(legend);

    // Position on right side of chart
    legendMerged.attr(
      "transform",
      (d, i) =>
        `translate(${this.width + this.margin.left + 10}, ${this.margin.top + i * 20})`,
    );

    // Apply colour and text
    legendMerged.select("rect").attr("fill", (d) => d.color);
    legendMerged.select("text").text((d) => d.label);

    // Remove unused entries
    legend.exit().remove();
  }
}
