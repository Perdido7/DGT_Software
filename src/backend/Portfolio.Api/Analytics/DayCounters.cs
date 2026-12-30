namespace Portfolio.Api.Analytics;

/// <summary>The counters of one day as they are in storage, plus the events being added to them.</summary>
public sealed class DayCounters
{
    public const string OverflowKey = "other";

    private readonly string _partition;
    private readonly int _maxKeysPerDimension;
    private readonly Dictionary<Counter, CounterEntity> _counters;
    private readonly HashSet<CounterEntity> _changed = [];

    public DayCounters(string partition, IEnumerable<CounterEntity> stored, int maxKeysPerDimension)
    {
        _partition = partition;
        _maxKeysPerDimension = maxKeysPerDimension;
        _counters = stored.ToDictionary(entity => new Counter(entity.Dimension, entity.Key));
    }

    public IReadOnlyCollection<CounterEntity> Changed => _changed;

    public void Add(AnalyticsEvent e)
    {
        foreach (var counter in Counter.For(e))
        {
            var entity = GetOrAdd(IsOverLimit(counter) ? counter with { Key = OverflowKey } : counter);
            entity.Count++;
            _changed.Add(entity);
        }
    }

    private bool IsOverLimit(Counter counter) =>
        counter.HasOpenKeys
        && counter.Key != Counter.Direct
        && !_counters.ContainsKey(counter)
        && _counters.Keys.Count(existing => existing.Dimension == counter.Dimension) >= _maxKeysPerDimension;

    private CounterEntity GetOrAdd(Counter counter)
    {
        if (!_counters.TryGetValue(counter, out var entity))
        {
            entity = new CounterEntity
            {
                PartitionKey = _partition,
                RowKey = TableKeys.Counter(counter),
                Dimension = counter.Dimension,
                Key = counter.Key
            };
            _counters.Add(counter, entity);
        }

        return entity;
    }
}
