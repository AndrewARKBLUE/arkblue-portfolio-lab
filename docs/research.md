# How the expected returns, the outcome range and the steadier mix were chosen

Written for Portfolio Lab 1.8.0 and extended for 1.9.0, December 2026. This note says what changed in the math, how it was tested, what the tests showed and what they can't show. Nothing here is investment advice, and no test of the past covers the years ahead.

## The problem

Before 1.8, Portfolio Lab expected every ticker to keep earning its past average return, as NVIDIA's developer example does, and it centered its outcome range on whatever the optimized mix had earned in the months it was picked from.

Both lean on the weakest number in the whole calculation. Ten years of monthly returns say a lot about how much a ticker swings and very little about what it will earn: a stock that swings 30% a year has an average that is uncertain by about 10 points a year after a decade. An optimizer then picks exactly the tickers whose averages came out highest, so luck is selected along with merit. This is well known:

- Lim, Shanthikumar and Vahn, [Fragility of CVaR in portfolio optimization](https://escholarship.org/uc/item/5pp7z1z8) (2009): mixes from Mean-CVaR optimization are unreliable because of estimation errors in the mean and in CVaR, which the optimization makes worse.
- Jorion, [Bayes-Stein Estimation for Portfolio Analysis](https://econpapers.repec.org/RePEc:cup:jfinqa:v:21:y:1986:i:03:p:279-292_01) (1986): the sample average is a poor estimate of expected return, and pulling averages toward a common value improves portfolio choice.
- DeMiguel, Garlappi and Uppal, Optimal Versus Naive Diversification (Review of Financial Studies, 2009): with realistic amounts of history, optimized portfolios rarely beat an equal split out of sample.

A second problem was Portfolio Lab's own. Its default scenarios were 1,000 random draws, so the mix depended on the random seed.

## What 1.8 does

**Expected returns.** For each ticker, per month:

    long-run estimate = cash now + (0.35 / √12) × shared risk
    expected return   = long-run estimate + share kept × (past average − long-run estimate)

- *cash now* is the average Treasury bill return of the last 12 months.
- *shared risk* is the part of the ticker's monthly swings that moves with the equal-weight basket of all your tickers: its covariance with the basket divided by the basket's standard deviation, never below zero.
- *share kept*, set automatically, is 0.04² / (0.04² + the ticker's yearly variance / years of history). It is the usual way to weigh a noisy measurement against a prior belief: 0.04 says a ticker's true long-run return is probably within about 4 points a year of the estimate. Set by hand, the share kept is 1 minus the doubt level, the same for every ticker.

**Scenarios.** The optimizer sees the real months, each ticker shifted by one amount so that its average equals its expected return. No random draw is involved. NVIDIA's generated scenarios remain an option, drawn so that every month is used the same number of times, in pairs with mirrored noise.

**The outcome range.** The mix's months are replayed in 12-month chunks around its expected return. Each replay also shifts every month by one random amount with standard deviation √(share kept) × the standard error of the mix's past average, because the true average is unknown.

The optimization itself is unchanged: the Mean-CVaR linear program of NVIDIA's example, with NVIDIA's scaling of the risk dial.

## The two numbers

- **0.35** is the yearly reward per unit of risk for a broad basket. US stocks earned 7.8% a year more than Treasury bills from 1926 to 2018 with yearly swings of 18.4%, a ratio of 0.42 (from the data below). Prices at the start of 2026 implied about 4.2% a year over 10-year Treasuries ([Damodaran's implied equity risk premium](https://pages.stern.nyu.edu/~adamodar/New_Home_Page/datafile/histimpl.html)), which is a lower ratio. 0.35 sits toward the cautious end, because promising too much does more harm than promising too little.
- **4%** is how far a ticker's true return may sit from its estimate.

To try other values, change `SHARPE` and `TAU` at the top of `tests/make_math_cases.py` and run the study again.

## The test

`tests/research/projection_study.py` replays history. Every 12 months it picks a mix from the 120 months before (30% cap, no cash), once from past averages and once from blended returns, and then looks at months neither had seen. It needs monthly returns you supply; none are stored in this repository.

    python tests/research/projection_study.py --returns 30_Industry_Portfolios.CSV --cash F-F_Research_Data_Factors.CSV

Both files come from [Kenneth French's data library](https://mba.tuck.dartmouth.edu/pages/faculty/ken.french/data_library.html). The numbers below are from its value-weighted monthly returns for July 1926 to December 2018, 30 random lists of 10 industries, seed 180. Industry portfolios hold every listed company of their time, so they carry no hindsight about which companies survived.

**Where the real outcome landed in each outcome range.** A good range has the real outcome below its rough case 10% of the time, below its middle 50%, and above its strong case 10%.

| Range | Years ahead | Cases | Below the rough case | Below the middle | Above the strong case | Middle too high, a year |
| --- | --- | --- | --- | --- | --- | --- |
| Before 1.8 | 1 | 2,460 | 16% | 58% | 8% | +3.5% |
| Before 1.8 | 5 | 2,340 | 25% | 72% | 3% | +3.9% |
| Before 1.8 | 10 | 2,190 | 38% | 73% | 3% | +3.9% |
| Before 1.8 | 20 | 1,890 | 43% | 69% | 5% | +3.5% |
| 1.8 | 1 | 2,460 | 10% | 44% | 12% | −2.3% |
| 1.8 | 5 | 2,340 | 6% | 42% | 6% | −1.7% |
| 1.8 | 10 | 2,190 | 4% | 40% | 8% | −1.1% |
| 1.8 | 20 | 1,890 | 1% | 40% | 10% | −1.0% |

**The next 12 months**, averaged over the lists:

| Mix | Return a year | Avg loss, worst 5% of months | Sharpe ratio |
| --- | --- | --- | --- |
| Past averages, dial 50 | 11.6% | 10.5% | 0.489 |
| Blended, dial 50 | 12.1% | 10.6% | 0.509 |
| Past averages, dial 75 | 11.8% | 9.6% | 0.545 |
| Blended, dial 75 | 12.0% | 9.6% | 0.560 |
| Equal split | 12.1% | 10.6% | 0.517 |

Blended returns gave the higher Sharpe ratio in 20 of 30 lists at dial 50 and in 22 of 30 at dial 75.

**A second set, single stocks.** The same script on daily prices of 20 large US stocks from 1990 to 2022 (the sample that ships with the skfolio Python package), with `--prices`. These are companies that were large in 2022, so every method looks better here than it would have at the time.

| Range | Years ahead | Cases | Below the rough case | Below the middle | Above the strong case | Middle too high, a year |
| --- | --- | --- | --- | --- | --- | --- |
| Before 1.8 | 5 | 540 | 52% | 84% | 2% | +11.6% |
| Before 1.8 | 10 | 390 | 75% | 93% | 0% | +14.0% |
| 1.8 | 5 | 540 | 3% | 45% | 15% | −0.9% |
| 1.8 | 10 | 390 | 5% | 43% | 8% | −0.7% |

Over the next 12 months, blended returns gave the higher Sharpe ratio in 18 of 30 lists at dial 50 (0.623 against 0.595) and in 26 of 30 at dial 25 (0.623 against 0.524). An equal split did better than both (0.704). For 2019 to 2022 this run used Treasury bill rates that aren't redistributed here; any monthly Treasury bill series in the same layout will do.

**A third set, where the old way did better.** The app's 10 starter tickers, on real prices from 2006 to 2026: one list, and 10 years that no mix had seen. Mixes picked from past averages earned 21.6% a year against 15.3% for blended at dial 50 (Sharpe ratio 1.06 against 0.94), and the 1.8 outcome ranges were too low. The same few technology stocks led for the whole decade, which is exactly the case where trusting past winners pays. One list over one decade can't settle anything, but it is the case most users will look at first, so it belongs here.

## 1.9: the steadier mix

**The problem.** One run of the optimizer put the money in 4 to 6 of 10 tickers, and which ones depended on the exact months it saw: shown one half of the same history or another, it often gave the same ticker nothing or the full 30%.

**What 1.9 does.** The months are split in two at random, 100 ways. The optimizer runs on each of the 200 halves as if it were the whole history (a half's expected returns use the whole history's cash rate and length), and the weights are averaged. Every month is used equally, and the draw is fixed, so the same prices give the same mix. Under each weight the app shows in how many of the halves the ticker was picked at all.

**The test.** The same script and lists, with 1.8's single run beside the average, on months neither saw:

| Next 12 months, dial 50 | Industries, 1.8 | Industries, 1.9 | Stocks, 1.8 | Stocks, 1.9 |
| --- | --- | --- | --- | --- |
| Sharpe ratio | 0.509 | 0.528 | 0.623 | 0.678 |
| Avg loss, worst 5% of months | 10.6% | 10.3% | 9.5% | 8.9% |
| Tickers held, of 10 | 4.9 | 9.5 | 6.4 | 9.8 |
| Money moved at each yearly pick | 21% | 12% | 25% | 12% |

- The average had the higher Sharpe ratio in 24 of 30 industry lists and 26 of 30 stock lists; at dial 25 in 30 and 17; at dial 75 in 17 and 24, a tie on industries (0.562 against 0.560). At dial 50 returns were equal, so the gain is smaller losses.
- The outcome ranges held as before: 10 years on, industries landed below the rough case 4% of the time and below the middle 38%; stocks 6% and 39%.
- **The bad-month loss shown** against the same mix's next 5 years. Industries: 9.5% shown, 9.0% after, worse than shown half the time. Stocks: 8.4% shown, 8.6% after, worse 58% of the time (1.8: 8.2% and 9.3%, worse 66%). Starter tickers: 4.8% shown, 7.9% after, in 6 overlapping cases.
- **How often a ticker was picked** says how firm its weight is. A year later, the weight of a ticker picked in 3 of 4 halves or more had typically moved by 10 to 13% of its size; one picked in under 1 of 4, by 43 to 45%.
- On the starter tickers (one list) the average did better at dial 50 and 75 (Sharpe ratio 0.97 against 0.94, and 0.81 against 0.76) and slightly worse at dial 25 (1.16 against 1.18). The app's walk-forward test ends at $84,496, against $91,181 for one run and $132,289 for an equal split.
- An equal split still had the highest Sharpe ratio on stocks (0.704).

## What this does not show

- That blended returns will do better from now on. The tests cover US markets, mostly large companies, in a century that was kind to US stocks.
- That the range is right for your tickers, or for every stretch of time. The table pools 82 years of starting dates; within it there were decades when any range was too low and decades when it was too high.
- That an optimized mix beats an equal split. In these tests it mostly didn't on return. What the risk dial did deliver is its ordering: a more careful dial gave smaller losses in bad months that followed.
- Twenty-year results for single stocks: the stock set has only 90 such cases, all starting in 2000 to 2002.

## Measured once, not kept as a script

These were measured while building 1.8 and 1.9 and are not reproduced by a script in this repository.

- The steadier mix still depends a little on its draw. On the starter tickers, another draw of the 100 splits moved 2.5% of the money on average, and 100 other draws ended the walk-forward test between $83,496 and $88,269; 17 ended below the $84,496 shown. Averaging 20 bootstrap resamples, tried first, moved 10%.
- Also tried, and no better on unseen months: changing the mix only halfway each year, a long-run estimate from the market instead of your list, 20 years of history instead of 10, and daily prices.

- On version 1.7.1 and the starter tickers, two random seeds gave mixes that differed by 16% of the portfolio on average, and the walk-forward result it showed ($173,755) was reached by 6 of 200 other seeds; the middle of those was $128,747.
- NVIDIA's generated scenarios, with enough of them to be steady (4,800 per pick), gave no better mixes out of sample than the real months on the industry data: Sharpe ratio 0.514 against 0.517. That is why real months became the default.
- With every month used equally, mirrored pairs and exact averages, two draws of 2,400 generated scenarios differed by about 3% of the portfolio on the starter tickers.
- For ranges started in 1936 to 1965, every range built from cash plus a reward for risk was too low, by 3 to 5 points a year; for those started in 1976 to 2008 the 1.8 range was within about 1 point.
- Rewards from 0.30 to 0.45 and doubt from 0% to 6% were tried. US history alone favours 0.40 to 0.45; 0.35 was kept as the cautious choice.
- Making the share kept the same for every ticker, instead of smaller for jumpier ones, gave outcome ranges that were too rosy for single stocks, by 2 to 6 points a year.
