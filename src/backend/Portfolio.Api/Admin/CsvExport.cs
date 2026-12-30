using System.Globalization;
using System.Text;
using Portfolio.Api.Analytics;

namespace Portfolio.Api.Admin;

public static class CsvExport
{
    public static string Write(IEnumerable<DailyCount> counts)
    {
        var csv = new StringBuilder("date,dimension,key,count\r\n");
        foreach (var count in counts)
        {
            csv.Append(CultureInfo.InvariantCulture,
                $"{count.Date:yyyy-MM-dd},{Field(count.Dimension)},{Field(count.Key)},{count.Count}\r\n");
        }

        return csv.ToString();
    }

    /// <summary>
    /// A spreadsheet runs a cell that starts with one of these characters as a formula, even inside quotes. A leading
    /// apostrophe makes it plain text.
    /// </summary>
    public static string Field(string value)
    {
        if (value is ['=' or '+' or '-' or '@' or '\t' or '\r' or '\n', ..])
        {
            value = "'" + value;
        }

        return value.AsSpan().ContainsAny(",\"\r\n") ? $"\"{value.Replace("\"", "\"\"")}\"" : value;
    }
}
