import useResizeObserver from "@components/charts/hooks/use-resize-observer";
import { Months } from "@static/constants";
import { max, rollup } from "d3-array";
import { axisLeft } from "d3-axis";
import { scaleBand, scaleLinear, scaleSequential } from "d3-scale";
import { interpolateYlGnBu } from "d3-scale-chromatic";
import { select } from "d3-selection";
import { stack } from "d3-shape";
import { toPng } from "html-to-image";
import { forwardRef, useEffect, useImperativeHandle, useRef } from "react";

interface HorizontalBarChartProps {
  h?: number;

  mt?: number;
  mr?: number;
  mb?: number;
  ml?: number;

  barPadding?: number;
  leftOffset?: number;

  data: any[];
  isStacked: boolean;
  handleRef?: any;
}

const StackedHorizontalChart = forwardRef(function StackedHorizontalChart(
  {
    h = 500,
    mt = 10,
    mr = 64,
    mb = 20,
    ml = 60,
    data,
    isStacked,
    barPadding = 0.2,
    leftOffset = 0,
    handleRef
  }: HorizontalBarChartProps,
  ref
) {
  const containerRef = useRef(null);
  const svgRef = useRef(null);
  const ro = useResizeObserver(containerRef);
  const roWidth = ro?.width;

  useImperativeHandle(handleRef || ref, () => ({
    downloadChart() {
      handleDownloadPng();
    },
    getBase64() {
      return getBase64PNG();
    }
  }));

  useEffect(() => {
    if (!roWidth || !data?.length) return;
    const chartWidth: number = roWidth;

    const svg = select(svgRef.current).attr("width", chartWidth).attr("height", h);

    svg.select(".content").attr("transform", `translate(${ml},${mt})`);

    const y = scaleBand()
      .range([0, h - mt - mb])
      .domain(Months)
      .padding(barPadding);

    svg
      .select(".y-axis")
      .join("g")
      .attr("transform", `translate(${leftOffset},0)`)
      .call(axisLeft(y).tickSizeOuter(0) as any);

    function handleLegendClick(key, seriesData, color) {
      const filteredData = seriesData.filter((series) => series.key === key);

      const rawMax = max(filteredData, (series) => max(series, (d) => d[1] - d[0]));
      const maxValue = rawMax !== undefined && Number.isFinite(rawMax) && rawMax > 0 ? rawMax : 1;

      const xValue: any = scaleLinear()
        .domain([0, maxValue])
        .range([0, Math.max(0, chartWidth - ml - mr)]);

      svg
        .select(".chart")
        .selectAll("g")
        .data(filteredData)
        .join("g")
        .attr("fill", color)
        .selectAll("rect")
        .data((d) => d)
        .join("rect")
        .attr("x", Math.max(0, xValue(0) || 0))
        .attr("y", (d) => y(d.data.month) || 0)
        .attr("height", Math.max(0, y.bandwidth() || 0))
        .attr("width", (d) => Math.max(0, xValue(d[1]) - xValue(d[0]) || 0));

      svg
        .select(".chart")
        .join("g")
        .data(filteredData)
        .selectAll("text")
        .data((d) => d)
        .join("text")
        .attr("font-size", 10)
        .attr("class", "legend-text")
        .attr("y", (d) => (y(d.data.month) || 0) + y.bandwidth() / 2 + 5)
        .attr("x", (d) => Math.max(0, xValue(d[1]) - xValue(d[0]) || 0) + 10)
        .text((d) => (Number.isNaN(d[1]) ? null : d[1] - d[0]));

      svg.selectAll("line").remove();
    }

    function handleReset(seriesData, colors, x) {
      svg
        .select(".chart")
        .selectAll("g")
        .data(seriesData)
        .join("g")
        .attr("fill", (d) => colors[d.index + 1])
        .selectAll("rect")
        .data((d) => d)
        .join("rect")
        .attr("x", (d) => Math.max(0, x(d[0]) || 0))
        .attr("y", (d) => y(d.data.month) || 0)
        .attr("height", Math.max(0, y.bandwidth() || 0))
        .attr("width", (d) => Math.max(0, (x(d[1]) ? x(d[1]) - x(d[0]) : x(d[0])) || 0));

      svg
        .select(".chart")
        .selectAll("g")
        .data(seriesData)
        .join("g")
        .selectAll("line")
        .data((d) => d)
        .join("line")
        .attr("x1", (d) => Math.max(0, x(d[1]) || 0)) // Position the line on the right edge of the rect
        .attr("x2", (d) => Math.max(0, x(d[1]) || 0))
        .attr("y1", (d) => y(d.data.month) || 0)
        .attr("y2", (d) => (y(d.data.month) || 0) + y.bandwidth()) // Extend the line for the full height of the rect
        .attr("stroke", "red") // Set the line color for the right border
        .attr("stroke-width", 0.6);

      svg.selectAll(".legend-text").remove();
    }

    if (isStacked) {
      svg.selectAll(".legend-text").remove();
      const years = Array.from(new Set(data.map((sg) => sg.year))).filter(Boolean);

      const colorScale = scaleSequential(interpolateYlGnBu).domain([
        0,
        Math.ceil(1.5 * Math.max(1, years.length))
      ]);

      const colors = Array.from({ length: years.length + 1 }, (_, i) => colorScale(i));

      const num = Math.ceil(Math.max(1, (chartWidth - ml - mr) / 38));

      const rows = Math.floor(years.length / num);
      svg.attr("height", h + rows * 40 + 30);

      const series = Array.from(
        rollup(
          data,
          (v) => Object.fromEntries(v.map((d) => [d.year, d.value])),
          (d) => d.month
        ),
        ([month, yrs]) => ({ month, ...yrs })
      );

      const rawMaxV = Math.max(
        0,
        ...series.map((o) => years.map((k) => o[k] ?? 0).reduce((a, b) => a + b, 0))
      );
      const maxV = Number.isFinite(rawMaxV) && rawMaxV > 0 ? rawMaxV : 1;

      const x: any = scaleLinear()
        .domain([0, maxV])
        .range([0, Math.max(0, chartWidth - ml - mr)]);

      const seriesData = years.length ? stack().keys(years)(series) : [];

      svg
        .select(".chart")
        .selectAll("g")
        .data(seriesData)
        .join("g")
        .attr("fill", (d) => colors[d.index + 1])
        .selectAll("rect")
        .data((d) => d)
        .join("rect")
        .attr("x", (d) => Math.max(0, x(d[0]) || 0))
        .attr("y", (d) => y(d.data.month) || 0)
        .attr("height", Math.max(0, y.bandwidth() || 0))
        .attr("width", (d) => Math.max(0, x(d[1]) - x(d[0]) || 0));

      svg
        .select(".chart")
        .selectAll("g")
        .data(seriesData)
        .join("g")
        .selectAll("line")
        .data((d) => d)
        .join("line")
        .attr("x1", (d) => Math.max(0, x(d[1]) || 0)) // Position the line on the right edge of the rect
        .attr("x2", (d) => Math.max(0, x(d[1]) || 0))
        .attr("y1", (d) => y(d.data.month) || 0)
        .attr("y2", (d) => (y(d.data.month) || 0) + y.bandwidth()) // Extend the line for the full height of the rect
        .attr("stroke", "red") // Set the line color for the right border
        .attr("stroke-width", (d) => (d[1] ? 0.6 : 0));

      let legendWidth = Math.max(0, chartWidth - ml - mr) / (years.length + 1);

      if (legendWidth < 38) {
        legendWidth = 38;
      }

      const legend = svg
        .select(".legend")
        .attr("transform", `translate(${-ml}, ${h - mt - mb + 10})`);

      legend
        .selectAll("rect")
        .data(years.concat("All"))
        .join("rect")
        .attr("x", (d, i) => (i % num) * legendWidth + ml)
        .attr("y", (d, i) => Math.floor(i / num) * 40)
        .attr("width", Math.max(0, legendWidth - 2))
        .attr("height", 20)
        .attr("fill", (d, i) => (d == "All" ? "#ccc" : colors[i + 1]))
        .style("cursor", "pointer")
        .on("click", (event, d) =>
          d == "All"
            ? handleReset(seriesData, colors, x)
            : handleLegendClick(d, seriesData, colors[years.indexOf(d) + 1])
        );

      legend
        .selectAll("text")
        .data(years.concat("All"))
        .join("text")
        .attr("x", (d, i) => (i % num) * legendWidth + ml + 5)
        .attr("y", (d, i) => Math.floor(i / num) * 40 + 35)
        .text((d) => d)
        .style("font-size", "13px");
    } else {
      const rawMax = max(data, (d) => d.value);
      const maxValue = Number.isFinite(rawMax) && rawMax > 0 ? rawMax : 1;
      const x: any = scaleLinear()
        .domain([0, maxValue])
        .range([0, Math.max(0, chartWidth - ml - mr)]);
      svg
        .select(".chart")
        .selectAll("rect")
        .data(data)
        .join("rect")
        .attr("x", 0)
        .attr("y", (d) => y(d.Month) || 0)
        .attr("width", (d) => Math.max(0, (d.value ? x(d.value) : 0) || 0))
        .attr("height", Math.max(0, y.bandwidth() || 0))
        .attr("fill", "#3182CE");
      svg
        .select(".chart")
        .selectAll("text")
        .data(data)
        .join("text")
        .attr("font-size", 10)
        .attr("y", (d) => (y(d.Month) || 0) + y.bandwidth() / 2 + 4)
        .attr("x", (d) => Math.max(0, (d.value ? x(d.value) : 0) || 0) + 3)
        .text((d) => d.value ?? 0);
    }
  }, [roWidth, h, data, isStacked, mt, mr, mb, ml, barPadding, leftOffset]);

  const handleDownloadPng = async () => {
    if (!containerRef.current || !ro) return;
    try {
      const pngUrl = await toPng(containerRef.current, {
        backgroundColor: "#FFFFFF" // Ensure background is white
      });
      const downloadLink = document.createElement("a");
      downloadLink.href = pngUrl;
      downloadLink.download = ".png";
      downloadLink.click();
    } catch (error) {
      console.error("Error generating PNG:", error);
      throw error;
    }
  };

  const getBase64PNG = async () => {
    if (!containerRef.current || !ro) {
      return null;
    }

    try {
      const dataUrl = await toPng(containerRef.current, {
        backgroundColor: "#FFFFFF"
      });
      const result = dataUrl.split(",")[1];
      return result;
    } catch (error) {
      console.error("❌ Error in getBase64PNG:", error);
      return null;
    }
  };
  return (
    <div ref={containerRef} style={{ position: "relative" }}>
      <svg width={roWidth} height={h} ref={svgRef}>
        <g className="content">
          <g className="x-axis" />
          <g className="y-axis" />
          <g className="chart" />
          <g className="legend"></g>
        </g>
      </svg>
    </div>
  );
});

export default StackedHorizontalChart;
