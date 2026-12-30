using Portfolio.Api.Analytics;

namespace Portfolio.UnitTests;

public class DayCountersTests
{
    [Fact]
    public void Adds_to_stored_counters_and_reports_only_the_changed_ones()
    {
        CounterEntity[] stored = [Stored("page", "/", 5), Stored("page", "/recruiter", 7)];
        var counters = new DayCounters("20261230", stored, maxKeysPerDimension: 50);

        counters.Add(Visit(source: null));
        counters.Add(Visit(source: null));

        Assert.Equal(7, stored[0].Count);
        Assert.Contains(stored[0], counters.Changed);
        Assert.DoesNotContain(stored[1], counters.Changed);
    }

    [Fact]
    public void Counts_new_values_as_other_when_the_day_is_full()
    {
        var counters = new DayCounters("20261230", [], maxKeysPerDimension: 3);

        foreach (var source in new[] { "one", "two", "three", "four", "five", "one" })
        {
            counters.Add(Visit(source));
        }

        Assert.Equal(
            [("one", 2L), ("other", 2L), ("three", 1L), ("two", 1L)],
            counters.Changed
                .Where(counter => counter.Dimension == "source.visits")
                .Select(counter => (counter.Key, counter.Count))
                .OrderBy(counter => counter.Key, StringComparer.Ordinal));
        Assert.Equal(6, counters.Changed.Single(counter => counter is { Dimension: "total", Key: "visits" }).Count);
    }

    [Fact]
    public void Direct_visits_keep_their_name_when_the_day_is_full()
    {
        var counters = new DayCounters("20261230", [Stored("source.visits", "one", 1)], maxKeysPerDimension: 1);

        counters.Add(Visit(source: null));

        Assert.Contains(counters.Changed, counter => counter is { Dimension: "source.visits", Key: "direct", Count: 1 });
    }

    [Fact]
    public void Limit_does_not_apply_to_pages()
    {
        var counters = new DayCounters("20261230", [Stored("page", "/a", 1), Stored("page", "/b", 1)], maxKeysPerDimension: 1);

        counters.Add(Visit(source: null));

        Assert.Contains(counters.Changed, counter => counter is { Dimension: "page", Key: "/" });
    }

    private static AnalyticsEvent Visit(string? source) =>
        new(Guid.NewGuid(), EventTypes.PageView, "/", "en", Visit: true, Source: source);

    private static CounterEntity Stored(string dimension, string key, long count) =>
        new() { PartitionKey = "20261230", Dimension = dimension, Key = key, Count = count };
}
