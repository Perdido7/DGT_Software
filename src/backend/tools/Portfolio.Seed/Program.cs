// Replaces the analytics table of the local Azurite emulator with 90 days of invented traffic, to demonstrate the
// dashboard. It writes through the same store as the application, so the counters are real.
using Azure.Data.Tables;
using Portfolio.Api.Analytics;
using Portfolio.Seed;

var connectionString = Environment.GetEnvironmentVariable("AZURITE_TABLE_CONNECTION") ?? "UseDevelopmentStorage=true";
var table = new TableServiceClient(connectionString).GetTableClient("Analytics");
if (!table.Uri.IsLoopback)
{
    Console.Error.WriteLine($"Refused: {table.Uri.Host} is not this machine. This tool deletes the table first.");
    return 1;
}

await table.DeleteAsync();
using var store = new AnalyticsStore(table, new AnalyticsOptions { WriteTimeout = TimeSpan.FromMinutes(1) });

const int days = 90;
var now = DateTimeOffset.UtcNow;
var traffic = new SampleTraffic(new Random(20260101));
var total = 0;

for (var daysAgo = days - 1; daysAgo >= 0; daysAgo--)
{
    var day = now.AddDays(-daysAgo);
    var events = traffic.CreateDay(day.DayOfWeek, progress: 1 - (double)daysAgo / days);
    await store.RecordAsync(events, day);
    total += events.Count;
}

Console.WriteLine($"Stored {total} sample events for {days} days in {table.Uri}.");
return 0;
