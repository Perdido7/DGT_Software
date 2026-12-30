type Format = (...args: (string | number)[]) => string;

export interface PlaygroundText {
  name: string;
  summary: string;
  advantages: string[];
  disadvantages: string[];
  when: string;
  nodes: Record<string, { label: string; text: string }>;
  controls: Record<string, string>;
  metrics: Record<string, string>;
  log: Record<string, Format>;
}

export const playground: Record<string, PlaygroundText> = {
  'event-driven': {
    name: 'Event-driven orders',
    summary:
      'The customer gets a response as soon as the order is safely in the broker. A worker processes it later. Switch the worker off and send orders: responses stay just as fast.',
    advantages: ['A slow or stopped worker does not block customers', 'Retries happen without the customer waiting', 'The queue absorbs peaks'],
    disadvantages: ['The result is not visible immediately', 'Messages can arrive twice, so the worker must be idempotent', 'One more system to operate and monitor'],
    when: 'the caller needs to know that the work was accepted, not that it is finished.',
    nodes: {
      client: { label: 'Client', text: 'Sends an order and waits only for the confirmation that it was accepted.' },
      gateway: { label: 'API gateway', text: 'Single entry point: terminates TLS, checks the token and forwards the request.' },
      service: { label: 'Orders service', text: 'Validates the order and publishes a message. Responds with 202 Accepted.' },
      broker: { label: 'Message broker', text: 'Keeps messages until a worker confirms them. The stack shows how many are waiting.' },
      worker: { label: 'Worker', text: 'Takes one message at a time. A failure returns the message for another attempt after a growing delay.' },
      database: { label: 'Database', text: 'Stores the processed order. The order number makes a repeated write harmless.' },
      dlq: { label: 'Dead-letter queue', text: 'Holds messages that failed three times, so one bad message cannot block the rest. Someone has to look here.' },
    },
    controls: { send: 'Send order', burst: 'Send 5 orders', replay: 'Replay dead letters', failure: 'Worker failure rate', offline: 'Worker offline' },
    metrics: { response: 'Response time', waiting: 'Waiting', processed: 'Processed', retries: 'Retries', dead: 'Dead letters' },
    log: {
      accepted: (n) => `Order ${n}: accepted, response sent to the client`,
      processed: (n) => `Order ${n}: processed and saved`,
      retry: (n, attempt, s) => `Order ${n}: attempt ${attempt} failed, retry in ${s} s`,
      dead: (n, max) => `Order ${n}: failed ${max} times, moved to the dead-letter queue`,
      replayed: (n) => `Replaying dead letters: ${n}`,
    },
  },
  'circuit-breaker': {
    name: 'Circuit breaker',
    summary:
      'A failing provider answers slowly. After three failures in a row the breaker opens and requests get a fallback at once. Turn on the traffic, break the provider, then switch the breaker off to compare.',
    advantages: ['Customers do not wait for a dependency that is down', 'The provider gets time to recover', 'Threads and connections are not exhausted'],
    disadvantages: ['The fallback has to be acceptable to the business', 'Thresholds need tuning with real traffic', 'Each instance usually keeps its own state'],
    when: 'you call a remote dependency that can fail slowly and you have a reasonable answer without it.',
    nodes: {
      client: { label: 'Client', text: 'Waits for the response. The latency below is what it experiences.' },
      service: { label: 'Checkout service', text: 'Needs an answer from the payment provider to respond.' },
      breaker: { label: 'Circuit breaker', text: 'Closed: calls pass. Open: calls are blocked for five seconds. Half-open: one trial call decides.' },
      provider: { label: 'Payment provider', text: 'An external system outside our control. When it fails, each call ends with a 1.8 s timeout.' },
      fallback: { label: 'Fallback', text: 'Accepts the payment for later processing instead of returning an error.' },
    },
    controls: { send: 'Send request', traffic: 'Continuous traffic', failing: 'Provider failing', enabled: 'Breaker enabled' },
    metrics: { state: 'Breaker', latency: 'Last latency', provider: 'Provider calls', served: 'Served', fallbacks: 'Fallbacks', closed: 'closed', open: 'open', halfOpen: 'half-open' },
    log: {
      opened: (n) => `Breaker opened after a failure (${n} in a row)`,
      halfOpen: () => 'Breaker half-open: the next call is a trial',
      closed: () => 'Trial succeeded, breaker closed',
      fallback: (n) => `Request ${n}: answered with the fallback`,
      timeout: (n, s) => `Request ${n}: failed after a ${s} s timeout`,
    },
  },
  'cache-aside': {
    name: 'Cache-aside',
    summary:
      'The service asks the cache first and the database only on a miss. Read product A twice, then change its price without clearing the cache and read it again to see stale data.',
    advantages: ['Repeated reads are fast and spare the database', 'The system still works when the cache is down', 'Only requested data takes up memory'],
    disadvantages: ['Data can be stale until it expires or is cleared', 'The first read after a miss is slower', 'Many simultaneous misses can overload the database'],
    when: 'data is read far more often than it changes and a short delay in updates is acceptable.',
    nodes: {
      client: { label: 'Client', text: 'Reads product pages and occasionally changes a price.' },
      service: { label: 'Catalog service', text: 'Owns the caching logic: look up, read on a miss, store the result.' },
      cache: { label: 'Cache', text: 'Keeps entries for the configured time. The letters show what it currently holds.' },
      database: { label: 'Database', text: 'The source of truth. Correct, but the slowest step.' },
    },
    controls: { readA: 'Read product A', readB: 'Read product B', update: 'Change A, keep cache', updateInvalidate: 'Change A, clear cache', ttl: 'Time to live', offline: 'Cache offline' },
    metrics: { ratio: 'Hit ratio', latency: 'Last latency', hits: 'Hits', misses: 'Database reads', stale: 'Stale reads' },
    log: {
      hit: (k) => `Product ${k}: cache hit`,
      miss: (k) => `Product ${k}: cache miss, read from the database and stored`,
      stale: (k) => `Product ${k}: cache hit, but the data is out of date`,
      bypass: (k) => `Product ${k}: cache is down, read from the database`,
      updated: (k) => `Product ${k}: changed in the database, cache still holds the old version`,
      invalidated: (k) => `Product ${k}: changed in the database, cache entry is being cleared`,
      evicted: (k) => `Product ${k}: removed from the cache`,
    },
  },
  autoscaling: {
    name: 'Scale to zero',
    summary:
      'This is how the container behind this site is meant to run. With no traffic there are no replicas and no compute cost. Send one request and watch the cold start, then raise the load.',
    advantages: ['Idle time costs nothing', 'Capacity follows the traffic', 'No servers to maintain'],
    disadvantages: ['The first request waits for a cold start', 'State must live outside the container', 'Sudden peaks wait until new replicas are ready'],
    when: 'traffic is irregular and an occasional slow first response is an acceptable price.',
    nodes: {
      client: { label: 'Visitors', text: 'Send requests at the rate you choose.' },
      ingress: { label: 'Ingress', text: 'Holds requests while no replica has free capacity. The stack shows how many are waiting.' },
      r0: { label: 'Replica 1', text: 'Handles three requests at once in this model.' },
      r1: { label: 'Replica 2', text: 'Started when the first replica cannot keep up.' },
      r2: { label: 'Replica 3', text: 'Started only at a higher load.' },
      r3: { label: 'Replica 4', text: 'The configured maximum. It also protects the budget.' },
      storage: { label: 'Table storage', text: 'Keeps the state, because a replica can disappear at any moment.' },
    },
    controls: { send: 'Send request', rate: 'Load', warm: 'Keep one replica warm' },
    metrics: { replicas: 'Replicas', starting: 'Starting', waiting: 'Waiting', last: 'Last latency', p95: '95th percentile' },
    log: {
      cold: () => 'Cold start: no replica was running',
      out: (n) => `Scaling out to ${n}`,
      in: (n) => `Scaling in to ${n}`,
      zero: () => 'No traffic, scaled to zero',
    },
  },
  'gateway-routing': {
    name: 'Gateway and canary release',
    summary:
      'The gateway decides where a request goes and whether it enters at all. Raise the canary share, break version 2 and send orders. After three errors in a row traffic returns to version 1.',
    advantages: ['Authentication, limits and routing live in one place', 'A new version is tested on a small share of traffic', 'Rollback is a routing change, not a deployment'],
    disadvantages: ['The gateway must be highly available', 'It can grow into a place for business logic', 'Two versions must accept the same data'],
    when: 'several services share an entry point or a release has to be reversible within seconds.',
    nodes: {
      client: { label: 'Client', text: 'Calls one address and does not know how many services are behind it.' },
      gateway: { label: 'API gateway', text: 'Checks the token, allows six requests per five seconds and picks the target by path and weight.' },
      v1: { label: 'Orders v1', text: 'The stable version. It takes all traffic that does not go to the canary.' },
      v2: { label: 'Orders v2', text: 'The canary version. It receives the share set with the slider.' },
      catalog: { label: 'Catalog', text: 'A separate service, selected by the request path.' },
    },
    controls: { orders: 'GET /orders', catalog: 'GET /catalog', anonymous: 'Without a token', burst: '10 requests at once', canary: 'Canary share', broken: 'Version 2 broken' },
    metrics: { v1: 'To v1', v2: 'To v2', errors: 'Errors', rejected: 'Rejected', weight: 'Canary share' },
    log: {
      orders: (v) => `/orders answered by ${v}`,
      catalog: () => '/catalog answered by the catalog service',
      unauthorized: () => '401: no valid token, stopped at the gateway',
      limited: () => '429: limit of 6 requests per 5 s exceeded',
      failed: (v) => `500: ${v} returned an error`,
      rollback: (n) => `${n} errors in a row: canary share set to 0%`,
    },
  },
};
