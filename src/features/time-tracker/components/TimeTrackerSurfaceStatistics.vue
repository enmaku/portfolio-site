<template>
  <div class="tt-surface" data-testid="tt-surface-statistics">
    <div class="tt-surface__scroll">
      <div class="tt-stats">
        <q-select
          v-model="preset"
          :options="periodOptions"
          emit-value
          map-options
          outlined
          dense
          label="Period"
          class="full-width"
          data-testid="tt-stats-period"
        />

        <div v-if="preset === 'custom'" class="row q-col-gutter-sm">
          <div class="col-6">
            <q-input
              v-model="customStart"
              outlined
              dense
              label="Start"
              type="date"
              data-testid="tt-stats-custom-start"
            />
          </div>
          <div class="col-6">
            <q-input
              v-model="customEnd"
              outlined
              dense
              label="End"
              type="date"
              data-testid="tt-stats-custom-end"
            />
          </div>
        </div>

        <div v-if="periodCaption" class="tt-stats-period-nav">
          <div class="tt-stats-period-nav__side tt-stats-period-nav__side--start">
            <q-btn
              v-if="steppable"
              flat
              round
              class="tt-stats-period-nav__btn"
              icon="chevron_left"
              aria-label="Previous period"
              data-testid="tt-stats-period-prev"
              @click="periodOffset -= 1"
            />
          </div>
          <div
            class="tt-stats-period-nav__label text-caption text-grey-6"
            data-testid="tt-stats-period-label"
          >
            {{ periodCaption }}
          </div>
          <div class="tt-stats-period-nav__side">
            <q-btn
              v-if="steppable && periodOffset < 0"
              flat
              round
              class="tt-stats-period-nav__btn"
              icon="chevron_right"
              aria-label="Next period"
              data-testid="tt-stats-period-next"
              @click="periodOffset += 1"
            />
            <q-btn
              v-if="steppable && periodOffset < 0"
              flat
              round
              class="tt-stats-period-nav__btn"
              icon="last_page"
              aria-label="Current period"
              data-testid="tt-stats-period-current"
              @click="periodOffset = 0"
            >
              <q-tooltip>Current period</q-tooltip>
            </q-btn>
          </div>
        </div>

        <div class="tt-stats-kpis">
          <div class="tt-stats-kpi">
            <div class="tt-stats-kpi__label">Earned</div>
            <div class="tt-stats-kpi__value" data-testid="tt-stats-total-income">
              {{ formatUsdFromCents(report.totalIncomeCents) }}
            </div>
          </div>
          <div class="tt-stats-kpi">
            <div class="tt-stats-kpi__label">Hours</div>
            <div class="tt-stats-kpi__value" data-testid="tt-stats-total-hours">
              {{ formatDurationMs(report.totalHoursMs) }}
            </div>
          </div>
          <div class="tt-stats-kpi">
            <div class="tt-stats-kpi__label">$/hr</div>
            <div class="tt-stats-kpi__value" data-testid="tt-stats-dollars-per-hour">
              {{ formatHeadlineRate(report.dollarsPerHour) }}
            </div>
          </div>
        </div>

        <TimeTrackerStatsBar
          :bucket-series="report.bucketSeries"
          test-id="tt-stats-earnings-bar"
        />

        <section class="tt-stats-section">
          <div class="text-subtitle2">By project</div>
          <div class="tt-stats-pies">
            <div class="tt-stats-pie-block">
              <div class="text-caption text-grey-6 text-center">Hours</div>
              <TimeTrackerStatsPie
                :labels="projectHourLabels"
                :values="projectHourValues"
                :colors="projectColors"
                test-id="tt-stats-project-hours-pie"
              />
            </div>
            <div class="tt-stats-pie-block">
              <div class="text-caption text-grey-6 text-center">Income</div>
              <TimeTrackerStatsPie
                :labels="projectIncomeLabels"
                :values="projectIncomeValues"
                :colors="projectColors"
                test-id="tt-stats-project-income-pie"
              />
            </div>
          </div>
          <TimeTrackerStatsBreakdownTable :rows="projectTableRows" test-id="tt-stats-project-table" />
        </section>

        <section v-if="report.showClientBreakdown" class="tt-stats-section">
          <div class="text-subtitle2">By client</div>
          <div class="tt-stats-pies">
            <div class="tt-stats-pie-block">
              <div class="text-caption text-grey-6 text-center">Hours</div>
              <TimeTrackerStatsPie
                :labels="clientHourLabels"
                :values="clientHourValues"
                :colors="clientColors"
                test-id="tt-stats-client-hours-pie"
              />
            </div>
            <div class="tt-stats-pie-block">
              <div class="text-caption text-grey-6 text-center">Income</div>
              <TimeTrackerStatsPie
                :labels="clientIncomeLabels"
                :values="clientIncomeValues"
                :colors="clientColors"
                test-id="tt-stats-client-income-pie"
              />
            </div>
          </div>
          <TimeTrackerStatsBreakdownTable :rows="clientTableRows" test-id="tt-stats-client-table" />
        </section>
      </div>
    </div>
  </div>
</template>

<script setup>
import { computed, inject, ref, watch } from 'vue'
import { useTimeTrackerSettingsStore } from '../../../stores/timeTrackerSettings.js'
import { TIME_TRACKER_WORKSPACE_KEY } from '../composables/trackerSurfaces.js'
import { formatDurationMs, formatUsd, formatUsdFromCents } from '../formatDisplay.js'
import { defaultOwnerPrefs } from '../sessionPrefs.js'
import { buildStatisticsReport } from '../statistics/buildStatisticsReport.js'
import {
  fixedBucketUnitForPreset,
  isSteppableStatisticsPreset,
  resolveStatisticsPeriod,
} from '../statistics/resolveStatisticsPeriod.js'
import { chooseBucketUnit } from '../statistics/statisticsBucketization.js'
import { statsRowColor } from '../statistics/statsChartColors.js'
import TimeTrackerStatsBar from './TimeTrackerStatsBar.vue'
import TimeTrackerStatsBreakdownTable from './TimeTrackerStatsBreakdownTable.vue'
import TimeTrackerStatsPie from './TimeTrackerStatsPie.vue'

const workspace = inject(TIME_TRACKER_WORKSPACE_KEY)
const state = workspace.state
const settingsStore = useTimeTrackerSettingsStore()

const ownerPrefs = computed(() => {
  const uid = state.uid
  if (!uid) return defaultOwnerPrefs()
  return settingsStore.prefsFor(uid) ?? defaultOwnerPrefs()
})

const preset = computed({
  get: () => ownerPrefs.value.statisticsPreset,
  set: (next) => {
    const uid = state.uid
    if (!uid) return
    settingsStore.patchOwnerPrefs(uid, { statisticsPreset: next })
  },
})

const customStart = ref('')
// Whole periods back from the current one (0 = current, -1 = previous).
const periodOffset = ref(0)
const steppable = computed(() => isSteppableStatisticsPreset(preset.value))
watch(preset, () => {
  periodOffset.value = 0
})
const customEnd = ref('')

const periodOptions = [
  { label: 'Daily', value: 'day' },
  { label: 'Last 24 hours', value: 'last24h' },
  { label: 'Weekly', value: 'week' },
  { label: 'Last 7 days', value: 'last7d' },
  { label: 'Monthly', value: 'month' },
  { label: 'Last 30 days', value: 'last30d' },
  { label: 'Yearly', value: 'year' },
  { label: 'All time', value: 'all' },
  { label: 'Custom range', value: 'custom' },
]

const earliestEntryStartMs = computed(() => {
  let earliest = null
  for (const entry of state.timeEntries) {
    if (!Number.isFinite(entry.startedAt)) continue
    if (earliest == null || entry.startedAt < earliest) earliest = entry.startedAt
  }
  return earliest
})

const resolvedPeriod = computed(() => {
  const customStartMs = customStart.value ? Date.parse(`${customStart.value}T00:00:00`) : null
  const customEndMs = customEnd.value ? Date.parse(`${customEnd.value}T00:00:00`) : null
  return resolveStatisticsPeriod({
    preset: preset.value,
    now: Date.now(),
    customStartMs,
    customEndMs,
    earliestEntryStartMs: earliestEntryStartMs.value,
    offset: periodOffset.value,
  })
})

const bucketUnit = computed(() => {
  const period = resolvedPeriod.value
  if (!period.ok) return 'day'
  return (
    fixedBucketUnitForPreset(preset.value) ??
    chooseBucketUnit({ startMs: period.startMs, endMs: period.endMs })
  )
})

const emptyReport = {
  totalHoursMs: 0,
  totalIncomeCents: 0,
  dollarsPerHour: null,
  showClientBreakdown: false,
  clientRows: [],
  projectRows: [],
  bucketSeries: {
    unit: 'day',
    labels: [],
    titles: [],
    bucketStartMs: [],
    series: [],
    otherValuesCents: [],
  },
}

const report = computed(() => {
  if (!resolvedPeriod.value.ok) return emptyReport
  return buildStatisticsReport({
    timeEntries: state.timeEntries,
    projects: state.projects,
    clients: state.clients,
    invoices: state.invoices,
    range: resolvedPeriod.value,
    bucketUnit: bucketUnit.value,
    includeUnpaidInvoices: ownerPrefs.value.showUnpaidInvoicesInStatistics,
    includeUninvoiced: ownerPrefs.value.includeUninvoicedInStatistics,
  })
})

const periodCaption = computed(() => {
  const period = resolvedPeriod.value
  if (!period.ok) return 'Choose a valid start and end date.'
  if (!Number.isFinite(period.startMs) || !Number.isFinite(period.endMs)) return 'All recorded time'
  const formatter = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
  const start = formatter.format(period.startMs)
  const end = formatter.format(period.endMs)
  return start === end ? start : `${start} – ${end}`
})

function clientName(clientId) {
  if (!clientId) return 'No client'
  return state.clients.find((client) => client.id === clientId)?.name || clientId
}

function projectName(projectId) {
  return state.projects.find((project) => project.id === projectId)?.name || projectId
}

function mapRows(rows, nameForId, colorOffset) {
  return rows.map((row, index) => ({
    key: row.id ?? 'none',
    name: nameForId(row.id),
    hoursMs: row.hoursMs,
    incomeCents: row.incomeCents,
    dollarsPerHour: row.dollarsPerHour,
    color: statsRowColor(index, colorOffset),
  }))
}

const projectTableRows = computed(() => mapRows(report.value.projectRows, projectName, 0))
const clientTableRows = computed(() =>
  mapRows(report.value.clientRows, clientName, report.value.projectRows.length),
)

const projectColors = computed(() => projectTableRows.value.map((row) => row.color))
const clientColors = computed(() => clientTableRows.value.map((row) => row.color))

const clientHourLabels = computed(() => clientTableRows.value.map((row) => row.name))
const clientHourValues = computed(() => clientTableRows.value.map((row) => row.hoursMs / 3_600_000))
const clientIncomeLabels = computed(() => clientTableRows.value.map((row) => row.name))
const clientIncomeValues = computed(() =>
  clientTableRows.value.map((row) => row.incomeCents / 100),
)

const projectHourLabels = computed(() => projectTableRows.value.map((row) => row.name))
const projectHourValues = computed(() => projectTableRows.value.map((row) => row.hoursMs / 3_600_000))
const projectIncomeLabels = computed(() => projectTableRows.value.map((row) => row.name))
const projectIncomeValues = computed(() =>
  projectTableRows.value.map((row) => row.incomeCents / 100),
)

function formatHeadlineRate(value) {
  if (value == null) return '—'
  return formatUsd(value)
}
</script>

<style scoped>
.tt-stats {
  display: flex;
  flex-direction: column;
  gap: 16px;
  padding: 16px;
  min-width: 0;
}

/* Equal side columns keep the label centered whether or not the
   current-period button is showing. */
.tt-stats-period-nav {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr);
  align-items: center;
  column-gap: 4px;
  min-height: 48px;
  margin: -8px 0;
}

/* 48px is the minimum comfortable touch target. */
.tt-stats-period-nav__btn {
  width: 48px;
  height: 48px;
  min-width: 48px;
  min-height: 48px;
  font-size: 18px;
}

.tt-stats-period-nav__side {
  display: flex;
  align-items: center;
}

.tt-stats-period-nav__side--start {
  justify-content: flex-end;
}

.tt-stats-period-nav__label {
  text-align: center;
}

.tt-stats-kpis {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 8px;
}

.tt-stats-kpi {
  min-width: 0;
  padding: 10px 8px;
  border-radius: 10px;
  text-align: center;
  background: rgba(255, 255, 255, 0.05);
}

.body--light .tt-stats-kpi {
  background: rgba(0, 0, 0, 0.04);
}

.tt-stats-kpi__label {
  font-size: 11px;
  letter-spacing: 0.04em;
  text-transform: uppercase;
  color: rgba(255, 255, 255, 0.55);
}

.body--light .tt-stats-kpi__label {
  color: rgba(0, 0, 0, 0.54);
}

.tt-stats-kpi__value {
  margin-top: 4px;
  font-size: 0.98rem;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.tt-stats-section {
  display: flex;
  flex-direction: column;
  gap: 12px;
  min-width: 0;
}

.tt-stats-pies {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  gap: 8px;
  align-items: start;
}

.tt-stats-pie-block {
  min-width: 0;
}
</style>
