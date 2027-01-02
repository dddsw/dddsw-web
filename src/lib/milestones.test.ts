import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import {
	callForPapersStatus,
	daysUntil,
	Milestone,
	MilestoneDetails,
	Status,
	votingStatus,
	windowStatus
} from './milestones';

describe('daysUntil', () => {
	const withDate = (date?: string) => () =>
		date ? new MilestoneDetails(Status.JustYouWait, date) : new MilestoneDetails(Status.NotYet);
	const day = Milestone.TheActualEventDay;

	it('counts whole days ignoring time of day', () => {
		const lookup = withDate('2030-06-15');
		expect(daysUntil(day, new Date('2030-06-05T23:59:00Z'), lookup)).toBe(10);
	});
	it('is zero on the day and negative afterwards', () => {
		const lookup = withDate('2030-06-15');
		expect(daysUntil(day, new Date('2030-06-15T09:00:00Z'), lookup)).toBe(0);
		expect(daysUntil(day, new Date('2030-06-17T09:00:00Z'), lookup)).toBe(-2);
	});
	it('is undefined when the milestone has no date', () => {
		expect(daysUntil(day, new Date(), withDate())).toBeUndefined();
	});
});

describe('MilestoneDetails', () => {
	describe('constructor', () => {
		describe('without date', () => {
			describe('Status.Done', () => {
				it('sets hasHappened to true', () => {
					const m = new MilestoneDetails(Status.Done);
					expect(m.hasHappened).toBe(true);
				});

				it('sets hasNotHappened to false', () => {
					const m = new MilestoneDetails(Status.Done);
					expect(m.hasNotHappened).toBe(false);
				});

				it('leaves formattedDate undefined', () => {
					const m = new MilestoneDetails(Status.Done);
					expect(m.formattedDate).toBeUndefined();
				});
			});

			describe('Status.NotYet', () => {
				it('sets hasHappened to false', () => {
					const m = new MilestoneDetails(Status.NotYet);
					expect(m.hasHappened).toBe(false);
				});

				it('sets hasNotHappened to true', () => {
					const m = new MilestoneDetails(Status.NotYet);
					expect(m.hasNotHappened).toBe(true);
				});

				it('leaves formattedDate undefined', () => {
					const m = new MilestoneDetails(Status.NotYet);
					expect(m.formattedDate).toBeUndefined();
				});
			});
		});

		describe('with date', () => {
			describe('Status.Done', () => {
				it('sets hasHappened to true', () => {
					const m = new MilestoneDetails(Status.Done, '2025-01-15');
					expect(m.hasHappened).toBe(true);
				});

				it('sets hasNotHappened to false', () => {
					const m = new MilestoneDetails(Status.Done, '2025-01-15');
					expect(m.hasNotHappened).toBe(false);
				});

				it('sets formattedDate in en-GB long format', () => {
					const m = new MilestoneDetails(Status.Done, '2025-01-15');
					expect(m.formattedDate).toBe('15 January 2025');
				});
			});

			describe('Status.NotYet', () => {
				it('sets hasHappened to false', () => {
					const m = new MilestoneDetails(Status.NotYet, '2099-12-31');
					expect(m.hasHappened).toBe(false);
				});

				it('sets hasNotHappened to true', () => {
					const m = new MilestoneDetails(Status.NotYet, '2099-12-31');
					expect(m.hasNotHappened).toBe(true);
				});

				it('sets formattedDate in en-GB long format', () => {
					const m = new MilestoneDetails(Status.NotYet, '2099-12-31');
					expect(m.formattedDate).toBe('31 December 2099');
				});
			});

			describe('Status.JustYouWait', () => {
				describe('with a past date', () => {
					it('sets hasHappened to true', () => {
						const m = new MilestoneDetails(Status.JustYouWait, '2020-01-01');
						expect(m.hasHappened).toBe(true);
					});

					it('sets hasNotHappened to false', () => {
						const m = new MilestoneDetails(Status.JustYouWait, '2020-01-01');
						expect(m.hasNotHappened).toBe(false);
					});

					it('sets formattedDate in en-GB long format', () => {
						const m = new MilestoneDetails(Status.JustYouWait, '2020-01-01');
						expect(m.formattedDate).toBe('1 January 2020');
					});
				});

				describe('with a future date', () => {
					it('sets hasHappened to false', () => {
						const m = new MilestoneDetails(Status.JustYouWait, '2099-01-01');
						expect(m.hasHappened).toBe(false);
					});

					it('sets hasNotHappened to true', () => {
						const m = new MilestoneDetails(Status.JustYouWait, '2099-01-01');
						expect(m.hasNotHappened).toBe(true);
					});
				});

				describe('flips at UTC midnight', () => {
					afterEach(() => {
						vi.useRealTimers();
					});

					it('has not happened one ms before UTC midnight', () => {
						vi.setSystemTime(new Date('2026-05-15T23:59:59.999Z'));
						const m = new MilestoneDetails(Status.JustYouWait, '2026-05-16');
						expect(m.hasHappened).toBe(false);
					});

					it('has happened one ms after UTC midnight', () => {
						vi.setSystemTime(new Date('2026-05-16T00:00:00.001Z'));
						const m = new MilestoneDetails(Status.JustYouWait, '2026-05-16');
						expect(m.hasHappened).toBe(true);
					});
				});
			});
		});
	});

	describe('willBeHappeningSoon()', () => {
		let now: Date;

		beforeEach(() => {
			now = new Date('2026-03-25T12:00:00Z');
			vi.useFakeTimers();
			vi.setSystemTime(now);
		});

		afterEach(() => {
			vi.useRealTimers();
		});

		describe('without date', () => {
			it('returns false for Status.Done', () => {
				const m = new MilestoneDetails(Status.Done);
				expect(m.willBeHappeningSoon()).toBe(false);
			});

			it('returns false for Status.NotYet', () => {
				const m = new MilestoneDetails(Status.NotYet);
				expect(m.willBeHappeningSoon()).toBe(false);
			});
		});

		describe('when the milestone has already happened', () => {
			it('returns false for Status.Done with date', () => {
				const m = new MilestoneDetails(Status.Done, '2025-01-01');
				expect(m.willBeHappeningSoon()).toBe(false);
			});

			it('returns false for Status.JustYouWait with a past date', () => {
				const m = new MilestoneDetails(Status.JustYouWait, '2020-01-01');
				expect(m.willBeHappeningSoon()).toBe(false);
			});
		});

		describe('when the milestone has not happened yet', () => {
			it('returns true when the date is tomorrow', () => {
				const m = new MilestoneDetails(Status.NotYet, '2026-03-26');
				expect(m.willBeHappeningSoon()).toBe(true);
			});

			it('returns true when the date is just inside the one-month boundary', () => {
				const m = new MilestoneDetails(Status.NotYet, '2026-04-24');
				expect(m.willBeHappeningSoon()).toBe(true);
			});

			it('returns false when the date is just outside the one-month boundary', () => {
				const m = new MilestoneDetails(Status.NotYet, '2026-05-01');
				expect(m.willBeHappeningSoon()).toBe(false);
			});

			it('returns false when the date is far in the future', () => {
				const m = new MilestoneDetails(Status.NotYet, '2099-12-31');
				expect(m.willBeHappeningSoon()).toBe(false);
			});

			it('returns true for Status.JustYouWait within one month', () => {
				const m = new MilestoneDetails(Status.JustYouWait, '2026-04-10');
				expect(m.willBeHappeningSoon()).toBe(true);
			});

			it('returns false for Status.JustYouWait beyond one month', () => {
				const m = new MilestoneDetails(Status.JustYouWait, '2026-05-20');
				expect(m.willBeHappeningSoon()).toBe(false);
			});
		});
	});
});

describe('progressTo', () => {
	beforeEach(() => {
		vi.useFakeTimers();
	});
	afterEach(() => {
		vi.useRealTimers();
	});

	const opens = new MilestoneDetails(Status.JustYouWait, '2027-01-01');
	const closes = new MilestoneDetails(Status.JustYouWait, '2027-01-11');

	it.each([
		['before the first', '2026-12-25T00:00:00Z', 0],
		['a day in', '2027-01-02T00:00:00Z', 0.1],
		['halfway', '2027-01-06T00:00:00Z', 0.5],
		['after the next', '2027-01-12T00:00:00Z', 1]
	])('is in proportion to the time between the dates: %s', (_, now, expected) => {
		vi.setSystemTime(new Date(now));
		expect(opens.progressTo(closes)).toBeCloseTo(expected);
	});
	it('is 0 when either date is missing', () => {
		vi.setSystemTime(new Date('2027-01-06T00:00:00Z'));
		expect(new MilestoneDetails(Status.Done).progressTo(closes)).toBe(0);
		expect(opens.progressTo(new MilestoneDetails(Status.NotYet))).toBe(0);
	});
	it('is 1 once the next has been marked as done, whatever the dates', () => {
		vi.setSystemTime(new Date('2027-01-06T00:00:00Z'));
		expect(opens.progressTo(new MilestoneDetails(Status.Done))).toBe(1);
	});
	it('is 0 when the first was marked as done before its date', () => {
		vi.setSystemTime(new Date('2026-12-25T00:00:00Z'));
		expect(new MilestoneDetails(Status.Done, '2027-01-01').progressTo(closes)).toBe(0);
	});
});

describe('windowStatus', () => {
	const happened =
		(...done: Milestone[]) =>
		(milestone: Milestone) =>
			done.includes(milestone);
	const { OpenSessionVoting, CloseSessionVoting } = Milestone;

	it('is not open before the opening milestone', () => {
		expect(windowStatus(OpenSessionVoting, CloseSessionVoting, happened())).toBe('not-open');
	});
	it('is open once it has opened and not yet closed', () => {
		expect(windowStatus(OpenSessionVoting, CloseSessionVoting, happened(OpenSessionVoting))).toBe(
			'open'
		);
	});
	it('is closed once the closing milestone has happened', () => {
		expect(
			windowStatus(
				OpenSessionVoting,
				CloseSessionVoting,
				happened(OpenSessionVoting, CloseSessionVoting)
			)
		).toBe('closed');
	});
	it('gives the call for papers and voting their own windows', () => {
		expect(callForPapersStatus(happened(Milestone.OpenCallForSpeakers))).toBe('open');
		expect(votingStatus(happened(Milestone.OpenCallForSpeakers))).toBe('not-open');
	});
});

describe('fullDate', () => {
	it.each([
		['2027-04-24', 'Saturday 24th April 2027'],
		['2027-04-01', 'Thursday 1st April 2027'],
		['2027-04-02', 'Friday 2nd April 2027'],
		['2027-04-03', 'Saturday 3rd April 2027'],
		['2027-04-11', 'Sunday 11th April 2027'],
		['2027-04-22', 'Thursday 22nd April 2027']
	])('formats %s', (iso, expected) => {
		expect(new MilestoneDetails(Status.JustYouWait, iso).fullDate).toBe(expected);
	});
	it('is undefined without a date', () => {
		expect(new MilestoneDetails(Status.NotYet).fullDate).toBeUndefined();
	});
});

describe('date with a time', () => {
	it('has not happened until that time, and shows the UK date', () => {
		vi.useFakeTimers();
		try {
			const m = new MilestoneDetails(Status.JustYouWait, '2027-01-31T23:59:00Z');
			vi.setSystemTime(new Date('2027-01-31T23:58:00Z'));
			expect(m.hasHappened).toBe(false);
			vi.setSystemTime(new Date('2027-01-31T23:59:01Z'));
			expect(m.hasHappened).toBe(true);
			expect(m.formattedDate).toBe('31 January 2027');
		} finally {
			vi.useRealTimers();
		}
	});
});

describe('isoDate', () => {
	it('is the date as YYYY-MM-DD', () => {
		expect(new MilestoneDetails(Status.JustYouWait, '2027-04-24').isoDate).toBe('2027-04-24');
	});
	it('is undefined with no date', () => {
		expect(new MilestoneDetails(Status.NotYet).isoDate).toBeUndefined();
	});
});
