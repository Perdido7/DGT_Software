using System.Diagnostics.CodeAnalysis;
using System.Globalization;

namespace Portfolio.Api.Analytics;

/// <summary>An inclusive range of UTC days.</summary>
public sealed record DateRange(DateOnly From, DateOnly To)
{
    public const int MaxDays = 400;
    private const int DefaultDays = 30;

    private static readonly DateOnly Earliest = new(2020, 1, 1);
    private static readonly DateOnly Latest = new(2100, 1, 1);

    public int DayCount => To.DayNumber - From.DayNumber + 1;

    /// <summary>The equally long range that ends on the day before this one.</summary>
    public DateRange Previous => new(From.AddDays(-DayCount), From.AddDays(-1));

    public IEnumerable<DateOnly> Days() => Enumerable.Range(0, DayCount).Select(From.AddDays);

    public static DateRange LastDays(int count, DateOnly today) => new(today.AddDays(1 - count), today);

    public static DateRange Month(DateOnly firstDay) => new(firstDay, firstDay.AddMonths(1).AddDays(-1));

    /// <summary>Reads the query parameters. A missing value defaults so that the range covers the last 30 days.</summary>
    public static bool TryParse(
        string? from,
        string? to,
        DateOnly today,
        [NotNullWhen(true)] out DateRange? range,
        [NotNullWhen(false)] out string? error)
    {
        range = null;
        var end = today;
        if (!string.IsNullOrEmpty(to) && !TryParseDay(to, out end))
        {
            error = "to must be a date such as 2026-12-30.";
            return false;
        }

        var start = end.AddDays(1 - DefaultDays);
        if (!string.IsNullOrEmpty(from) && !TryParseDay(from, out start))
        {
            error = "from must be a date such as 2026-12-01.";
            return false;
        }

        var candidate = new DateRange(start, end);
        if (candidate.DayCount is < 1 or > MaxDays)
        {
            error = $"The range must cover 1 to {MaxDays} days.";
            return false;
        }

        range = candidate;
        error = null;
        return true;
    }

    public static bool TryParseMonth(string? month, out DateOnly firstDay) =>
        DateOnly.TryParseExact(month, "yyyy-MM", CultureInfo.InvariantCulture, DateTimeStyles.None, out firstDay)
        && IsSupported(firstDay);

    private static bool TryParseDay(string value, out DateOnly day) =>
        DateOnly.TryParseExact(value, "yyyy-MM-dd", CultureInfo.InvariantCulture, DateTimeStyles.None, out day)
        && IsSupported(day);

    private static bool IsSupported(DateOnly day) => day >= Earliest && day <= Latest;
}
