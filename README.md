# Global Development Data Visualisation

Group project for F20DV Data Visualisation & Analytics — Heriot-Watt University (2024–25).  
4-person team. My contributions: project lead, dataset sourcing, visual theme, `lineChart.js`, and the inter-chart slideshow/navigation system.

An interactive webpage exploring correlations between GDP, CO₂ emissions, life expectancy, unemployment, and electric power consumption across 38 years of global data (1980–2018).

---

## Charts

| Chart | File | Description |
|---|---|---|
| Bivariate Choropleth Map | `bivariateMap.js` | Two-variable colour encoding across world countries |
| Scatter Plot | `scatterPlot.js` | GDP vs CO₂ with country search and year filter |
| Line Chart | `lineChart.js` | Single-country trend over time with hover tooltip |
| Multi-Line Chart | `multiLineChart.js` | Country comparison across selected indicators |
| Stacked Area Chart | `areaChart.js` | Global aggregate trends stacked by region |

All five charts are linked — hovering on one highlights the corresponding country/year across all views. A year-slider animates the data from 1980 to 2018.

---

## My Contribution

- **Project lead** — coordinated task distribution and timelines across the team
- **Dataset** — sourced and cleaned the World Bank datasets across four CSV files
- **Theme** — designed the overall visual language, colour palette, and layout
- **`lineChart.js`** — implemented the full single-country line chart class (ES6, D3.js v7)
- **Slideshow** — built the inter-chart navigation system linking all five views

---

## Structure

```
global-dev-dataviz/
├── index.html
├── scripts/
│   ├── main.js             Entry point — loads data, initialises all charts
│   ├── lineChart.js        Line chart (my implementation)
│   ├── bivariateMap.js     Bivariate choropleth map
│   ├── scatterPlot.js      Scatter plot
│   ├── multiLineChart.js   Multi-line chart
│   └── areaChart.js        Stacked area chart
├── data/
│   ├── database1.csv       CO₂ and GDP data
│   ├── database2.csv       Life expectancy data
│   ├── database3.csv       Unemployment data
│   ├── database4.csv       Electric power consumption data
│   └── countries-50m.topo.json   World map topology
├── styles/
│   └── main.css
└── libs/
    └── d3/                 D3.js v7 (local copy)
```

---

## Running Locally

No build step required. Serve the project root with any static file server:

```bash
# Python
python -m http.server 8000

# Node
npx serve .
```

Then open `http://localhost:8000` in your browser.

> Opening `index.html` directly won't work due to ES module and CSV loading restrictions.

---

## Data Sources

All data sourced from the [World Bank Open Data](https://data.worldbank.org/) portal, covering 1980–2018.
