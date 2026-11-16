// F1 Filter: returns the activities that fit the user's time, energy and budget.
// Pure function - it does not touch the page or the network, it only reads the
// list it is given and returns a new list. This keeps filtering instant and easy to test:
//   filterActivities(activities, { maxMinutes: 60, myEnergy: 2, maxCost: 10 })
//
// Each criterion is optional: null means "any".
//   maxMinutes - time available: keep activities that take this long or less
//   myEnergy   - 1 low, 2 medium, 3 high: keep activities needing this much energy or less
//   maxCost    - budget in euro: keep activities that cost this much or less

function filterActivities(list, { maxMinutes = null, myEnergy = null, maxCost = null } = {}) {
  return list.filter((a) =>
    (maxMinutes === null || a.duration_mins <= maxMinutes) &&
    (myEnergy === null || a.energy <= myEnergy) &&
    (maxCost === null || Number(a.cost_eur) <= maxCost)
  );
}
