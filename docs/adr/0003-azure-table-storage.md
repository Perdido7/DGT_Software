# 0003. Azure Table Storage

Status: accepted, December 2026

## Context

Analytics writes a few events per visit and reads totals per day for one administrator. A repeated delivery must not count twice, and two replicas may write at the same time. There are no relations and no ad-hoc queries. The database must cost close to nothing when idle.

## Options

1. **Azure Table Storage.** Pay per operation and stored data. Transactions within one partition. No aggregation.
2. **Azure SQL Database, serverless.** Aggregation, indexes and constraints. After a pause, the first event has to wait until the database resumes.
3. **Cosmos DB, serverless.** More query power at a higher price per operation, and a second consistency model to understand.
4. **SQLite on a file share.** Simple, but two replicas would write to one file over a network share.
5. **Application Insights.** No code for storage, but sampling, its own retention and a data model made for telemetry.

## Decision

Option 1, with one table. The partition is a UTC day. A raw event and the daily counters it changes are written in one transaction:

- the insert of the event fails when its id exists, which makes the transaction idempotent;
- counters are updated with their ETag, so a concurrent change is noticed and the write repeated.

The dashboard reads counters and never scans events.

## Consequences

- Storage and operations cost cents at 10,000 visits a month.
- Counting is exact under concurrency and repeated delivery, without a lock service or a queue.
- **Negative:** every report must be planned at write time. A new counter starts at zero unless it is rebuilt from the raw events of the last 90 days.
- **Negative:** all writes of a day go to one partition and take turns inside a replica. This suits a portfolio and not a busy product.
- **Negative:** tables have no backup or soft delete. The CSV export is the only copy.
- **Negative:** the number of keys per dimension must be limited by the application.

## Revisit when

- a question needs combinations of dimensions, such as downloads by campaign and page;
- ETag conflicts or write timeouts appear in the logs;
- data must survive an accidental deletion.
