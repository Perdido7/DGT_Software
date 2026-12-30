// Monthly cost of the platform at three traffic levels. Explained in cost-estimate.md.
//
//   node docs/deployment/cost-model.mjs            prints the tables
//   node docs/deployment/cost-model.mjs --check    also compares the unit prices with the Azure Retail Prices API

const region = 'polandcentral';

// USD, Azure Retail Prices API, 30 December 2026. `free` is the monthly allowance of the subscription or billing account.
const meters = {
  vcpuActive: { price: 0.000024, free: 180_000, api: ['Azure Container Apps', 'Standard vCPU Active Usage'] },
  memoryActive: { price: 0.000003, free: 360_000, api: ['Azure Container Apps', 'Standard Memory Active Usage'] },
  vcpuIdle: { price: 0.000003, free: 180_000, api: ['Azure Container Apps', 'Standard vCPU Idle Usage'] },
  memoryIdle: { price: 0.000003, free: 360_000, api: ['Azure Container Apps', 'Standard Memory Idle Usage'] },
  requests: { price: 0.4 / 1e6, free: 2e6, api: ['Azure Container Apps', 'Standard Requests', 1e6] },
  tableGb: { price: 0.045, free: 0, api: ['Storage', 'LRS Data Stored', 1, 'Tables', 'Standard LRS'] },
  tableOperations: { price: 0.00036 / 1e4, free: 0, api: ['Storage', 'Batch Write Operations', 1e4, 'Tables', 'Standard LRS'] },
  logGb: { price: 2.99, free: 5, api: ['Log Analytics', 'Analytics Logs Data Ingestion'] },
  // Not returned by the API for this region. Zone 1 price from azure.microsoft.com/pricing/details/bandwidth.
  egressGb: { price: 0.087, free: 100 },
};

const assumptions = {
  vcpu: 0.25,
  memoryGib: 0.5,
  secondsInMonth: 730 * 3600,
  visitSeconds: 180, // from the first to the last request of a visit
  startSeconds: 10, // image start, billed as active
  cooldownSeconds: 300, // Container Apps waits this long after the last request
  requestsPerVisit: 50, // files and analytics beacons
  megabytesPerVisit: 1.5, // every asset of the site is 0.8 MB compressed, plus pages and a CV
  eventsPerVisit: 20,
  operationsPerEvent: 2, // read the counters of the day, then one transaction
  bytesPerEvent: 1_000, // one raw row with its keys and property names
  rawRetentionMonths: 3,
  counterGb: 0.05, // about 300 rows a day for 2 years, 200 bytes each
  logGb: 0.3, // 10 MB a day
};

const a = assumptions;

// Chance that at least one visit keeps the app awake at a random moment, for visits that arrive independently.
const awakeSeconds = (visits) =>
  a.secondsInMonth * (1 - Math.exp((-visits * (a.startSeconds + a.visitSeconds + a.cooldownSeconds)) / a.secondsInMonth));

const compute = (seconds, rate) => ({ [`vcpu${rate}`]: seconds * a.vcpu, [`memory${rate}`]: seconds * a.memoryGib });

const usage = (visits) => ({
  ...compute(awakeSeconds(visits), 'Active'),
  requests: visits * a.requestsPerVisit,
  egressGb: (visits * a.megabytesPerVisit) / 1000,
  tableOperations: visits * a.eventsPerVisit * a.operationsPerEvent,
  tableGb: (visits * a.eventsPerVisit * a.bytesPerEvent * a.rawRetentionMonths) / 1e9 + a.counterGb,
  logGb: a.logGb,
});

const cost = (amounts, withFree) =>
  Object.fromEntries(
    Object.entries(amounts).map(([name, amount]) => [
      name,
      Math.max(0, amount - (withFree ? meters[name].free : 0)) * meters[name].price,
    ]),
  );
const total = (costs) => Object.values(costs).reduce((sum, value) => sum + value, 0);
const usd = (value) => (value > 0 && value < 0.01 ? '<0.01' : value.toFixed(2));
const count = (value) => Math.round(value).toLocaleString('en-US');
const row = (...cells) => console.log(`| ${cells.join(' | ')} |`);
const header = (...cells) => (row(...cells), row(...cells.map((_, index) => (index ? '---:' : '---'))));

const levels = [100, 1_000, 10_000];
const amounts = levels.map(usage);

console.log('Usage per month\n');
header('', ...levels.map((visits) => `${count(visits)} visits`));
row('Hours awake', ...levels.map((visits) => count(awakeSeconds(visits) / 3600)));
row('vCPU-seconds (free: 180,000)', ...amounts.map((u) => count(u.vcpuActive)));
row('GiB-seconds (free: 360,000)', ...amounts.map((u) => count(u.memoryActive)));
row('HTTP requests (free: 2 million)', ...amounts.map((u) => count(u.requests)));
row('Egress, GB (free: 100)', ...amounts.map((u) => u.egressGb.toFixed(1)));
row('Table operations', ...amounts.map((u) => count(u.tableOperations)));
row('Table data, GB', ...amounts.map((u) => u.tableGb.toFixed(2)));
row('Logs, GB (free: 5)', ...amounts.map((u) => u.logGb.toFixed(1)));

for (const [title, withFree] of [['With the free allowances', true], ['Without any free allowance', false]]) {
  const costs = amounts.map((u) => cost(u, withFree));
  console.log(`\n${title}, USD per month\n`);
  header('', ...levels.map((visits) => `${count(visits)} visits`));
  row('Compute', ...costs.map((c) => usd(c.vcpuActive + c.memoryActive)));
  row('Requests', ...costs.map((c) => usd(c.requests)));
  row('Egress', ...costs.map((c) => usd(c.egressGb)));
  row('Table storage and operations', ...costs.map((c) => usd(c.tableGb + c.tableOperations)));
  row('Logs', ...costs.map((c) => usd(c.logGb)));
  row('**Total**', ...costs.map((c) => `**${usd(total(c))}**`));
}

const alwaysAwake = compute(a.secondsInMonth, 'Active');
const alwaysIdle = compute(a.secondsInMonth, 'Idle');
console.log('\nCompute when the app never stops, USD per month\n');
header('', 'With free grant', 'Without');
row('`minReplicas: 0`, one replica kept awake by traffic', usd(total(cost(alwaysAwake, true))), usd(total(cost(alwaysAwake, false))));
row('`minReplicas: 1`, idle all month', usd(total(cost(alwaysIdle, true))), usd(total(cost(alwaysIdle, false))));

const twoReplicas = compute(2 * a.secondsInMonth, 'Active');
row('Upper limit: two busy replicas all month', usd(total(cost(twoReplicas, true))), usd(total(cost(twoReplicas, false))));

const idleCost = total(cost(alwaysIdle, true));
let breakEven = 0;
while (total(cost(compute(breakEven * 3600, 'Active'), true)) < idleCost) breakEven++;
console.log(`\nminReplicas: 1 is cheaper once the app would be awake for more than about ${breakEven} of 730 hours.`);

if (process.argv.includes('--check')) {
  console.log('\nUnit prices against the API\n');
  for (const [name, { price, api }] of Object.entries(meters)) {
    if (!api) continue;
    const [serviceName, meterName, unit = 1, productName, skuName] = api;
    const filter = Object.entries({ serviceName, meterName, productName, skuName, armRegionName: region, priceType: 'Consumption' })
      .filter(([, value]) => value)
      .map(([field, value]) => `${field} eq '${value}'`)
      .join(' and ');
    const response = await fetch(`https://prices.azure.com/api/retail/prices?$filter=${encodeURIComponent(filter)}`);
    if (!response.ok) throw new Error(`${name}: the API answered ${response.status}. Try again in a minute.`);
    const { Items: items } = await response.json();
    // Tiered meters start with a free tier of price 0.
    const current = Math.max(...items.map((item) => item.retailPrice)) / unit;
    console.log(`${Math.abs(current - price) < 1e-12 ? 'same   ' : 'CHANGED'} ${name}: ${price} -> ${current}`);
    await new Promise((resolve) => setTimeout(resolve, 1500));
  }
}
