import { useBreakpointValue } from "@chakra-ui/react";
import useResizeObserver from "@components/charts/hooks/use-resize-observer";
import { tooltipHelpers, useTooltip } from "@components/charts/hooks/use-tooltip";
import { Months } from "@static/constants";
import { max, min } from "d3-array";
import { axisBottom, axisLeft } from "d3-axis";
import { scaleBand, scalePoint, scaleSequential } from "d3-scale";
import { interpolateSpectral } from "d3-scale-chromatic";
import { select } from "d3-selection";
import { area, line } from "d3-shape";
import { toPng } from "html-to-image";
import { forwardRef, useEffect, useImperativeHandle, useRef } from "react";

import { TraitsTooltipRenderer } from "./static-data";

interface HorizontalBarChartProps {
  h?: number;

  mt?: number;
  mr?: number;
  mb?: number;
  ml?: number;
  data: any[];

  barPadding?: number;
  leftOffset?: number;
  /** gets the chart's methods; next/dynamic does not pass `ref` on to the chart */
  handleRef?: any;
}

const LineGraph = forwardRef(function LineGraph(
  {
    h: hProp = 2000,
    mt = 30,
    mr: mrProp = 60,
    mb = 50,
    ml: mlProp = 60,
    data,
    handleRef
  }: HorizontalBarChartProps,
  ref
) {
  const containerRef = useRef(null);
  const svgRef = useRef(null);
  const ro = useResizeObserver(containerRef);
  const roWidth = ro?.width;
  useTooltip(containerRef);
  const isSmall = useBreakpointValue({ base: true, md: false });

  useImperativeHandle(handleRef || ref, () => ({
    downloadChart() {
      handleDownloadPng();
    },
    getBase64() {
      return getBase64PNG();
    }
  }));

  useEffect(() => {
    if (!roWidth || !data.length) return;
    const chartWidth: number = roWidth;
    const ml = isSmall ? 30 : mlProp;
    const mr = isSmall ? 30 : mrProp;
    let h = hProp;

    const tip = select(containerRef.current).select(".tooltip");
    const tipHelpers = tooltipHelpers(tip, TraitsTooltipRenderer, 10, -50);

    const tooltip = select("body")
      .append("div")
      .attr("id", "tooltip")
      .style("position", "absolute")
      .style("display", "none")
      .style("background", "#333")
      .style("color", "#fff")
      .style("padding", "5px 10px")
      .style("border-radius", "5px")
      .style("font-size", "10px")
      .style("pointer-events", "none");
    data.sort((a, b) => a.name.localeCompare(b.name));
    const traits = Array.from(new Set(data.map((series) => series.name.split("|")[0])));
    const colorScale = scaleSequential(interpolateSpectral).domain([0, traits.length - 1]);
    function color(d) {
      const index = traits.indexOf(d);
      return colorScale(index);
    }

    const svg = select(svgRef.current);
    const width = chartWidth - ml - mr;
    h = mt + mb + (data.length + traits.length) * 50;
    const num = Math.ceil((chartWidth - ml - mr - ml) / 38);
    const rows = Math.floor(traits.length / num);
    const height = h - mt - mb;

    function abbreviateLabel(label, maxLength) {
      return label.length > maxLength ? label.substring(0, maxLength) + "..." : label;
    }

    const x = scalePoint()
      .domain(Months)
      .range([0, width - ml]);

    const modifiedData: any[] = [{ name: data[0].name.split("|")[0], values: [] }];

    let currentCategory = null;

    data.forEach((d) => {
      const category = d.name.split("|")[0];

      if (currentCategory !== category && currentCategory !== null) {
        modifiedData.push({ name: category, values: [] });
      }

      modifiedData.push(d);
      currentCategory = category;
    });

    const y = scaleBand()
      .domain(modifiedData.map((d) => d.name))
      .range([0, height]);

    svg
      .attr("width", chartWidth)
      .attr("height", h + 30 + rows * 40)
      .append("g")
      .attr("transform", `translate(${ml},${mt})`);

    svg.select(".content").attr("transform", `translate(${ml},${mt})`);

    function ridge(d, key) {
      const filteredData = data.filter((series) => series.name.split("|")[0] === key);
      const minValue = min(
        filteredData.flatMap((series) => series.values),
        (d) => d.value
      );
      const maxValue = max(
        filteredData.flatMap((series) => series.values),
        (d) => d.value
      );
      return (d - minValue + 1) / (maxValue - minValue + 1);
    }

    svg
      .select(".x-axis")
      .join("g")
      .attr("transform", `translate(${ml},${height})`)
      .call(
        axisBottom(x).tickFormat((d) => {
          const label = String(d); // ensure it's a string
          return isSmall ? label.charAt(0) : label;
        })
      )
      .selectAll("text")
      .style("font-size", "10px");

    svg
      .select(".y-axis")
      .join("g")
      .attr("transform", `translate(${ml - 10},${y.bandwidth() / 2})`)
      .call(axisLeft(y).tickSize(0))
      .call((g) => g.select(".domain").remove())
      .selectAll("text")
      .style("font-size", "10px");

    svg.selectAll(".y-axis .tick").each(function (d) {
      const tick = select(this);
      const label = d?.split?.("|")[2];
      const textEl = tick.select("text");

      // Cleanup any previous rects
      tick.selectAll("rect").remove();

      if (label?.startsWith("rgb")) {
        const bbox = textEl.node()?.getBBox();

        if (bbox) {
          tick
            .append("rect")
            .attr("x", -20)
            .attr("y", -20)
            .attr("width", 20)
            .attr("height", 20)
            .attr("fill", d?.split?.("|")[2]);
        }
      }

      // Always show the label text
      textEl.text(label?.startsWith("rgb") ? null : label?.replace(/00:00:00/g, ""));
    });

    const areaGenerator = area()
      .x((d, i) => x(Months[i]) + ml + x.bandwidth() / 2 || 0)
      .y1((d) => y(d.seriesName) + y.bandwidth() - ridge(d.value, d.seriesName.split("|")[0]) * 45)
      .y0((d) => y(d.seriesName) + y.bandwidth());

    svg
      .select(".chart")
      .selectAll(".ridgeline-area")
      .data(data)
      .join("path")
      .attr("class", "ridgeline-area")
      .attr("fill", (d) => color(d.name.split("|")[0]))
      .attr("opacity", 0.5)
      .attr("stroke", "none")
      .attr("d", (series) =>
        areaGenerator(
          series.values.map((d) => ({
            value: d.value,
            seriesName: series.name
          }))
        )
      )
      .on("mouseover", (event, d) => tipHelpers.mouseover(event, { data: d }))
      .on("mousemove", tipHelpers.mousemove)
      .on("mouseleave", tipHelpers.mouseleave);

    svg
      .select(".chart")
      .selectAll(".ridgeline")
      .data(data)
      .join("path")
      .attr("class", "ridgeline")
      .attr("fill", "none")
      .attr("stroke", (d) => color(d.name.split("|")[0]))
      .attr("stroke-width", 1.5)
      .attr("d", (series) =>
        line()
          .x((d: any, i: number) => x(Months[i]) + ml + x.bandwidth() / 2 || ml)
          .y(
            (d: any) =>
              y(series.name) + y.bandwidth() - ridge(d.value, series.name.split("|")[0]) * 45
          )(series.values)
      )
      .on("mouseover", (event, d) => tipHelpers.mouseover(event, { data: d }))
      .on("mousemove", tipHelpers.mousemove)
      .on("mouseleave", tipHelpers.mouseleave);

    svg
      .select(".heading")
      .selectAll("text")
      .data(traits)
      .join("text")
      .attr("x", ml)
      .attr("y", (d) => y(d) + y.bandwidth() - 10)
      .text((d) => abbreviateLabel(d + " :", (chartWidth - mr) / 14))
      .style("font-size", "16.5px");

    function handleLegendClick(key) {
      svg.select(".heading").selectAll("*").remove();
      const filteredData = data.filter((series) => series.name.split("|")[0] === key);
      h = mt + mb + (filteredData.length + 1) * 50;
      svg.attr("height", h + 30 + rows * 40);
      const colorScale = scaleSequential(interpolateSpectral).domain([0, filteredData.length - 1]);
      const y = scaleBand()
        .domain(filteredData.map((d) => d.name.split("|")[2]))
        .range([50, h - mt - mb]);

      const maxValue = max(
        filteredData.flatMap((series) => series.values),
        (d) => d.value
      );

      const minValue = min(
        filteredData.flatMap((series) => series.values),
        (d) => d.value
      );

      function ridge(d) {
        return (d - minValue + 1) / (maxValue - minValue + 1);
      }

      svg.select(".y-axis").selectAll("*").remove();
      svg
        .select(".y-axis")
        .join("g")
        .attr("transform", `translate(${ml - 10},${y.bandwidth() / 2})`)
        .call(axisLeft(y).tickSize(0))
        .call((g) => g.select(".domain").remove())
        .selectAll("text")
        .style("font-size", "10px");
      svg.selectAll(".y-axis .tick").each(function (d) {
        const tick = select(this);
        const textEl = tick.select("text");

        // Cleanup any previous rects
        tick.selectAll("rect").remove();

        if (d?.startsWith("rgb")) {
          const bbox = textEl.node()?.getBBox();

          if (bbox) {
            tick
              .append("rect")
              .attr("x", -20)
              .attr("y", -20)
              .attr("width", 20)
              .attr("height", 20)
              .attr("fill", d);
          }
        }

        // Always show the label text
        textEl.text(d?.startsWith("rgb") ? null : d?.replace(/00:00:00/g, ""));
      });
      svg.select(".chart").selectAll("*").remove();
      svg
        .select(".x-axis")
        .join("g")
        .attr("transform", `translate(${ml},${h - mt - mb})`)
        .call(
          axisBottom(x).tickFormat((d) => {
            const label = String(d); // ensure it's a string
            return isSmall ? label.charAt(0) : label;
          })
        )
        .selectAll("text")
        .style("font-size", "10px");
      svg
        .select(".chart")
        .selectAll(".ridgeline")
        .data(filteredData)
        .join("path")
        .attr("class", "ridgeline")
        .attr("fill", "none")
        .attr("stroke", (d, i) => colorScale(i))
        .attr("stroke-width", 1.5)
        .attr("d", (series) =>
          line()
            .x((d: any, i: number) => x(Months[i]) + ml + x.bandwidth() / 2 || ml)
            .y((d: any) => y(series.name.split("|")[2]) + y.bandwidth() - ridge(d.value) * 45)(
            series.values
          )
        )
        .on("mouseover", (event, d) => tipHelpers.mouseover(event, { data: d }))
        .on("mousemove", tipHelpers.mousemove)
        .on("mouseleave", tipHelpers.mouseleave);
      const areaGenerator = area()
        .x((d, i) => x(Months[i]) + ml + x.bandwidth() / 2 || 0)
        .y1((d) => y(d.seriesName.split("|")[2]) + y.bandwidth() - ridge(d.value) * 45)
        .y0((d) => y(d.seriesName.split("|")[2]) + y.bandwidth());

      svg
        .select(".chart")
        .selectAll(".ridgeline-area")
        .data(filteredData)
        .join("path")
        .attr("class", "ridgeline-area")
        .attr("fill", (d, i) => colorScale(i))
        .attr("opacity", 0.5)
        .attr("stroke", "none")
        .attr("d", (series) =>
          areaGenerator(
            series.values.map((d) => ({
              value: d.value,
              seriesName: series.name
            }))
          )
        )
        .on("mouseover", (event, d) => tipHelpers.mouseover(event, { data: d }))
        .on("mousemove", tipHelpers.mousemove)
        .on("mouseleave", tipHelpers.mouseleave);

      svg
        .select(".heading")
        .selectAll("text")
        .data([key])
        .join("text")
        .attr("x", ml)
        .attr("y", y.bandwidth() - 10)
        .text((d) => d + " :")
        .style("font-size", "16.5px");

      const legend = svg
        .select(".legend")
        .attr("transform", `translate(${-ml}, ${h - mt - mb + 10})`);

      let legendWidth = (chartWidth - ml - mr - ml) / (traits.length + 1);

      if (legendWidth < 38) {
        legendWidth = 38;
      }

      legend
        .selectAll("rect")
        .data(traits.concat("All"))
        .join("rect")
        .attr("x", (d, i) => (i % num) * legendWidth + ml + ml)
        .attr("y", (d, i) => Math.floor(i / num) * 45 + 20)
        .attr("width", legendWidth - 2)
        .attr("height", 20)
        .attr("fill", (d) => (d == "All" ? "#ccc" : color(d)))
        .style("cursor", "pointer")
        .on("click", (event, d) => (d == "All" ? handleReset() : handleLegendClick(d)));
    }

    function handleReset() {
      svg.select(".heading").selectAll("*").remove();
      h = mt + mb + (data.length + traits.length) * 50;
      svg.attr("height", h + 30 + rows * 40);

      svg.select(".y-axis").selectAll("*").remove();
      svg
        .select(".y-axis")
        .join("g")
        .attr("transform", `translate(${ml - 10},${y.bandwidth() / 2})`)
        .call(axisLeft(y).tickSize(0))
        .call((g) => g.select(".domain").remove())
        .selectAll("text")
        .style("font-size", "10px");

      svg.selectAll(".y-axis .tick").each(function (d) {
        const tick = select(this);
        const label = d?.split?.("|")[2];
        const textEl = tick.select("text");

        // Cleanup any previous rects
        tick.selectAll("rect").remove();

        if (label?.startsWith("rgb")) {
          const bbox = textEl.node()?.getBBox();

          if (bbox) {
            tick
              .append("rect")
              .attr("x", -20)
              .attr("y", -20)
              .attr("width", 20)
              .attr("height", 20)
              .attr("fill", d?.split?.("|")[2]);
          }
        }

        // Always show the label text
        textEl.text(label?.startsWith("rgb") ? null : label?.replace(/00:00:00/g, ""));
      });
      svg.select(".chart").selectAll("*").remove();
      svg
        .select(".x-axis")
        .join("g")
        .attr("transform", `translate(${ml},${h - mt - mb})`)
        .call(
          axisBottom(x).tickFormat((d) => {
            const label = String(d);
            return isSmall ? label.charAt(0) : label;
          })
        )
        .selectAll("text")
        .style("font-size", "10px");
      svg
        .select(".chart")
        .selectAll(".ridgeline")
        .data(data)
        .join("path")
        .attr("class", "ridgeline")
        .attr("fill", "none")
        .attr("stroke", (d) => color(d.name.split("|")[0]))
        .attr("stroke-width", 1.5)
        .attr("d", (series) =>
          line()
            .x((d: any, i: number) => x(Months[i]) + ml + x.bandwidth() / 2 || ml)
            .y(
              (d: any) =>
                y(series.name) + y.bandwidth() - ridge(d.value, series.name.split("|")[0]) * 45
            )(series.values)
        )
        .on("mouseover", (event, d) => tipHelpers.mouseover(event, { data: d }))
        .on("mousemove", tipHelpers.mousemove)
        .on("mouseleave", tipHelpers.mouseleave);

      const areaGenerator = area()
        .x((d, i) => x(Months[i]) + ml + x.bandwidth() / 2 || 0)
        .y1(
          (d) => y(d.seriesName) + y.bandwidth() - ridge(d.value, d.seriesName.split("|")[0]) * 45
        )
        .y0((d) => y(d.seriesName) + y.bandwidth());

      svg
        .select(".chart")
        .selectAll(".ridgeline-area")
        .data(data)
        .join("path")
        .attr("class", "ridgeline-area")
        .attr("fill", (d) => color(d.name.split("|")[0]))
        .attr("opacity", 0.5)
        .attr("stroke", "none")
        .attr("d", (series) =>
          areaGenerator(
            series.values.map((d) => ({
              value: d.value,
              seriesName: series.name
            }))
          )
        )
        .on("mouseover", (event, d) => tipHelpers.mouseover(event, { data: d }))
        .on("mousemove", tipHelpers.mousemove)
        .on("mouseleave", tipHelpers.mouseleave);

      svg
        .select(".heading")
        .selectAll("text")
        .data(traits)
        .join("text")
        .attr("x", ml)
        .attr("y", (d) => y(d) + y.bandwidth() - 10)
        .text((d) => d + " :")
        .style("font-size", "16.5px");

      const legend = svg
        .select(".legend")
        .attr("transform", `translate(${-ml}, ${h - mt - mb + 10})`);

      let legendWidth = (chartWidth - ml - mr - ml) / (traits.length + 1);

      if (legendWidth < 38) {
        legendWidth = 38;
      }

      legend
        .selectAll("rect")
        .data(traits.concat("All"))
        .join("rect")
        .attr("x", (d, i) => (i % num) * legendWidth + ml + ml)
        .attr("y", (d, i) => Math.floor(i / num) * 45 + 20)
        .attr("width", legendWidth - 2)
        .attr("height", 20)
        .attr("fill", (d) => (d == "All" ? "#ccc" : color(d)))
        .style("cursor", "pointer")
        .on("click", (event, d) => (d == "All" ? handleReset() : handleLegendClick(d)));
    }

    const legend = svg
      .select(".legend")
      .attr("transform", `translate(${-ml}, ${h - mt - mb + 10})`);

    let legendWidth = (chartWidth - ml - mr - ml) / (traits.length + 1);

    if (legendWidth < 38) {
      legendWidth = 38;
    }

    legend
      .selectAll("rect")
      .data(traits.concat("All"))
      .join("rect")
      .attr("x", (d, i) => (i % num) * legendWidth + ml + ml)
      .attr("y", (d, i) => Math.floor(i / num) * 45 + 20)
      .attr("width", legendWidth - 2)
      .attr("height", 20)
      .attr("fill", (d) => (d == "All" ? "#ccc" : color(d)))
      .style("cursor", "pointer")
      .on("click", (event, d) => (d == "All" ? handleReset() : handleLegendClick(d)));

    legend
      .selectAll("text")
      .data(traits.concat("All"))
      .join("text")
      .attr("x", (d, i) => (i % num) * legendWidth + ml + ml + 5)
      .attr("y", (d, i) => Math.floor(i / num) * 45 + 55)
      .text((d) => abbreviateLabel(d, legendWidth / 13))
      .style("font-size", "13px")
      .on("mouseover", (event, d) => {
        tooltip.style("display", "block").html(`<strong>${d}</strong>`);
      })
      .on("mousemove", (event) => {
        tooltip.style("left", `${event.pageX + 10}px`).style("top", `${event.pageY - 20}px`);
      })
      .on("mouseleave", () => {
        tooltip.style("display", "none");
      });

    return () => {
      tooltip.remove();
    };
  }, [roWidth, hProp, data, isSmall, mlProp, mrProp, mt, mb]);

  const handleDownloadPng = async () => {
    if (!svgRef.current) return;
    try {
      const pngUrl = await toPng(svgRef.current, {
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
      <svg width={roWidth} height={hProp} ref={svgRef}>
        <g className="content">
          <g className="x-axis" />
          <g className="y-axis" />
          <g className="chart" />
          <g className="heading" />
          <g className="legend"></g>
        </g>
      </svg>
      <div style={{ position: "absolute" }} className="tooltip" />
    </div>
  );
});

export default LineGraph;
