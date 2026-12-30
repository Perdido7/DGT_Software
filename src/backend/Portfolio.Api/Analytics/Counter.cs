namespace Portfolio.Api.Analytics;

/// <summary>One number that is kept per day, for example (page, /recruiter) or (source.visits, linkedin).</summary>
public readonly record struct Counter(string Dimension, string Key)
{
    /// <summary>The key of a visit that did not say where it came from.</summary>
    public const string Direct = "direct";

    /// <summary>Attribution dimensions are named "field.metric". Their keys come from links, so anyone can invent them.</summary>
    public bool HasOpenKeys => Dimension.Contains('.');

    /// <summary>
    /// Every counter that one event increases. An event touches at most eight counters, which
    /// <see cref="AnalyticsStore"/> relies on to fit a batch into one storage transaction.
    /// </summary>
    public static IEnumerable<Counter> For(AnalyticsEvent e)
    {
        switch (e.Type)
        {
            case EventTypes.PageView:
                yield return new(Dimensions.Total, Totals.PageViews);
                yield return new(Dimensions.Page, e.Path);
                yield return new(Dimensions.Language, e.Lang);
                break;
            case EventTypes.SectionView:
                yield return new(Dimensions.Section, e.Target!);
                break;
            case EventTypes.CvDownload:
                yield return new(Dimensions.CvDownload, e.Target!);
                break;
            case EventTypes.ContactClick:
                yield return new(Dimensions.Contact, e.Target!);
                break;
            case EventTypes.LinkClick:
                yield return new(Dimensions.Total, Totals.LinkClicks);
                yield return new(Dimensions.Contact, e.Target!);
                break;
            case EventTypes.PlaygroundInteraction:
                yield return new(Dimensions.Total, Totals.PlaygroundInteractions);
                yield return new(Dimensions.Playground, e.Target!);
                break;
        }

        if (e.Type is not (EventTypes.PageView or EventTypes.SectionView))
        {
            yield return new(Dimensions.Total, Totals.Interactions);
        }

        var attributedMetric = e.Type switch
        {
            EventTypes.PageView when e.Visit => Totals.Visits,
            EventTypes.CvDownload => Totals.CvDownloads,
            EventTypes.ContactClick => Totals.ContactClicks,
            _ => null
        };

        if (attributedMetric is null)
        {
            yield break;
        }

        yield return new(Dimensions.Total, attributedMetric);
        yield return new($"{Dimensions.Source}.{attributedMetric}", e.Source ?? Direct);
        yield return new($"{Dimensions.Referrer}.{attributedMetric}", e.Referrer ?? Direct);

        if (e.Medium is not null)
        {
            yield return new($"{Dimensions.Medium}.{attributedMetric}", e.Medium);
        }

        if (e.Campaign is not null)
        {
            yield return new($"{Dimensions.Campaign}.{attributedMetric}", e.Campaign);
        }
    }
}

public static class Dimensions
{
    public const string Total = "total";
    public const string Page = "page";
    public const string Section = "section";
    public const string CvDownload = "cv";
    public const string Contact = "contact";
    public const string Playground = "playground";
    public const string Language = "language";
    public const string Source = "source";
    public const string Medium = "medium";
    public const string Referrer = "referrer";
    public const string Campaign = "campaign";
}

/// <summary>Keys of the "total" dimension.</summary>
public static class Totals
{
    public const string Visits = "visits";
    public const string PageViews = "pageViews";
    public const string Interactions = "interactions";
    public const string CvDownloads = "cvDownloads";
    public const string ContactClicks = "contactClicks";
    public const string LinkClicks = "linkClicks";
    public const string PlaygroundInteractions = "playgroundInteractions";
}
