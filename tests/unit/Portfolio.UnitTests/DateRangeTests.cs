using Portfolio.Api.Analytics;

namespace Portfolio.UnitTests;

public class DateRangeTests
{
    private static readonly DateOnly s_today = new(2026, 12, 30);

    [Theory]
    [InlineData(null, null, "2026-12-01", "2026-12-30")]
    [InlineData("", "", "2026-12-01", "2026-12-30")]
    [InlineData("2026-12-24", null, "2026-12-24", "2026-12-30")]
    [InlineData(null, "2026-03-01", "2026-01-31", "2026-03-01")]
    [InlineData("2026-12-30", "2026-12-30", "2026-12-30", "2026-12-30")]
    [InlineData("2025-11-26", "2026-12-30", "2025-11-26", "2026-12-30")]
    public void Parses_range(string? from, string? to, string expectedFrom, string expectedTo)
    {
        Assert.True(DateRange.TryParse(from, to, s_today, out var range, out _));
        Assert.Equal(expectedFrom, range.From.ToString("O"));
        Assert.Equal(expectedTo, range.To.ToString("O"));
    }

    [Theory]
    [InlineData("2025-11-25", "2026-12-30")]
    [InlineData("2026-12-30", "2026-12-29")]
    [InlineData("30.12.2026", null)]
    [InlineData("2026-02-30", null)]
    [InlineData(null, "tomorrow")]
    [InlineData("0001-01-01", "0001-01-02")]
    [InlineData("9999-12-30", "9999-12-31")]
    public void Rejects_range(string? from, string? to)
    {
        Assert.False(DateRange.TryParse(from, to, s_today, out _, out var error));
        Assert.NotEmpty(error);
    }

    [Fact]
    public void Previous_range_has_the_same_length_and_ends_the_day_before()
    {
        var range = new DateRange(new(2026, 12, 1), new(2026, 12, 30));

        Assert.Equal(new DateRange(new(2026, 11, 1), new(2026, 11, 30)), range.Previous);
    }

    [Fact]
    public void Month_covers_a_leap_february()
    {
        Assert.True(DateRange.TryParseMonth("2028-02", out var firstDay));
        Assert.Equal(new DateRange(new(2028, 2, 1), new(2028, 2, 29)), DateRange.Month(firstDay));
    }

    [Theory]
    [InlineData(null)]
    [InlineData("2026-13")]
    [InlineData("2026-12-01")]
    [InlineData("0001-01")]
    public void Rejects_month(string? month) => Assert.False(DateRange.TryParseMonth(month, out _));
}
