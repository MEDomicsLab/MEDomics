import React, { useMemo, useState } from "react"
import ReactECharts from "echarts-for-react"
import { Alert, Form } from "react-bootstrap"

const toFiniteNumber = (value) => {
  const numericValue = Number(value)

  return Number.isFinite(numericValue)
    ? numericValue
    : null
}

/**
 * Axis bounds fitted to the data (with a margin), so that small changes between rounds are visible
 * @param {number} lowerLimit the axis never goes below this value
 * @param {number} upperLimit the axis never goes above this value (e.g. 1 for scores)
 */
const fittedBounds = (lowerLimit = 0, upperLimit = Infinity) => ({
  min: ({ min, max }) => {
    const margin = Math.max((max - min) * 0.2, Math.abs(max) * 0.01, 0.001)
    return Math.max(lowerLimit, Number((min - margin).toFixed(4)))
  },
  max: ({ min, max }) => {
    const margin = Math.max((max - min) * 0.2, Math.abs(max) * 0.01, 0.001)
    return Math.min(upperLimit, Number((max + margin).toFixed(4)))
  }
})

const RoundMetricsChart = ({
  roundResults = [],
  title = "Metrics over federated rounds",
  accuracyField,
  aucField,
  lossField,
  extraSeries = []
}) => {
  // fit the axes to the values (default) or show the full scale (scores from 0 to 1, loss from 0)
  const [fitToData, setFitToData] = useState(true)

  const option = useMemo(() => {
    if (
      !Array.isArray(roundResults) ||
      roundResults.length === 0
    ) {
      return null
    }

    const rounds = roundResults.map(
      (result, index) =>
        result?.round ?? index + 1
    )

    const series = []

    const addSeries = ({
      name,
      field,
      yAxisIndex = 0,
      type = "line"
    }) => {
      if (!field) {
        return
      }

      const values = roundResults.map(
        (result) =>
          toFiniteNumber(result?.[field])
      )

      const hasAtLeastOneValue =
        values.some(
          (value) => value !== null
        )

      if (!hasAtLeastOneValue) {
        return
      }

      series.push({
        name,
        type,
        yAxisIndex,
        data: values,

        smooth: true,
        connectNulls: true,

        symbol: "circle",
        symbolSize: 7,

        lineStyle: {
          width: 3
        },

        emphasis: {
          focus: "series"
        }
      })
    }

    // Accuracy
    addSeries({
      name: "Accuracy",
      field: accuracyField
    })

    // AUC
    addSeries({
      name: "AUC",
      field: aucField
    })

    // Loss
    addSeries({
      name: "Loss",
      field: lossField,
      yAxisIndex: 1
    })

    // Any additional metrics
    extraSeries.forEach((item) => {
      addSeries({
        name: item.name,
        field: item.field,
        type: item.type || "line",
        yAxisIndex:
          item.yAxisIndex ?? 0
      })
    })

    if (series.length === 0) {
      return null
    }

    return {
      title: {
        text: title,
        left: "center",

        textStyle: {
          fontSize: 16,
          fontWeight: 600
        }
      },

      tooltip: {
        trigger: "axis",

        axisPointer: {
          type: "line"
        },

        valueFormatter: (value) => {
          const numericValue =
            Number(value)

          if (
            !Number.isFinite(
              numericValue
            )
          ) {
            return "-"
          }

          return numericValue.toFixed(4)
        }
      },

      legend: {
        data: series.map(
          (item) => item.name
        ),

        top: 32
      },

      grid: {
        left: "4%",
        right: "5%",
        bottom: "12%",
        top: 90,
        containLabel: true
      },

      xAxis: {
        type: "category",

        boundaryGap: false,

        data: rounds,

        name: "Federated round",

        nameLocation: "middle",

        nameGap: 35,

        axisTick: {
          alignWithLabel: true
        }
      },

      yAxis: [
        {
          type: "value",

          name: "Score",

          ...(fitToData ? fittedBounds(0, 1) : { min: 0, max: 1 }),

          axisLabel: {
            formatter: (value) =>
              Number(value).toFixed(fitToData ? 3 : 2)
          }
        },

        {
          type: "value",

          name: "Loss",

          position: "right",

          ...(fitToData ? fittedBounds(0) : { min: 0 }),

          splitLine: { show: false },

          axisLabel: {
            formatter: (value) =>
              Number(value).toFixed(3)
          }
        }
      ],

      series
    }
  }, [
    roundResults,
    title,
    accuracyField,
    aucField,
    lossField,
    extraSeries,
    fitToData
  ])

  if (!option) {
    return (
      <Alert
        variant="light"
        className="text-center text-muted"
      >
        No round metrics are available.
      </Alert>
    )
  }

  return (
    <div>
      <div className="d-flex justify-content-end">
        <Form.Check
          type="switch"
          id={`fit-to-data-${title}`}
          label="Zoom on the values"
          title="On: the axes are fitted to the values, so small changes between rounds are visible. Off: full scale (scores from 0 to 1)."
          checked={fitToData}
          onChange={(event) => setFitToData(event.target.checked)}
          className="small text-muted"
        />
      </div>
      <ReactECharts
        option={option}
        style={{
          height: "420px",
          width: "100%"
        }}
        notMerge={true}
        lazyUpdate={true}
      />
    </div>
  )
}

export const TreeGrowthChart = ({
  roundResults = []
}) => {
  const option = useMemo(() => {
    if (
      !Array.isArray(roundResults) ||
      roundResults.length === 0
    ) {
      return null
    }

    const validResults =
      roundResults
        .map(
          (result, index) => ({
            round:
              result?.round ??
              index + 1,

            trees:
              toFiniteNumber(
                result?.global_num_trees
              )
          })
        )
        .filter(
          (result) =>
            result.trees !== null
        )

    if (
      validResults.length === 0
    ) {
      return null
    }

    return {
      title: {
        text: "Global tree growth",
        left: "center",

        textStyle: {
          fontSize: 16,
          fontWeight: 600
        }
      },

      tooltip: {
        trigger: "axis",

        axisPointer: {
          type: "shadow"
        }
      },

      grid: {
        left: "4%",
        right: "4%",
        bottom: "10%",
        top: 70,
        containLabel: true
      },

      xAxis: {
        type: "category",

        data:
          validResults.map(
            (result) =>
              result.round
          ),

        name: "Federated round",

        nameLocation: "middle",

        nameGap: 32
      },

      yAxis: {
        type: "value",

        name: "Number of trees",

        minInterval: 1
      },

      series: [
        {
          name: "Global trees",

          type: "bar",

          data:
            validResults.map(
              (result) =>
                result.trees
            ),

          barMaxWidth: 45,

          label: {
            show: true,
            position: "top"
          },

          emphasis: {
            focus: "series"
          }
        }
      ]
    }
  }, [roundResults])

  if (!option) {
    return (
      <Alert
        variant="light"
        className="text-center text-muted"
      >
        Tree growth information is not available.
      </Alert>
    )
  }

  return (
    <ReactECharts
      option={option}
      style={{
        height: "370px",
        width: "100%"
      }}
      notMerge={true}
      lazyUpdate={true}
    />
  )
}

export default RoundMetricsChart