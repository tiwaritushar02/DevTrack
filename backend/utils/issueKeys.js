const mongoose = require("mongoose");
const Issue = require("../models/issueModel");
const Counter = mongoose.model("IssueCounter", new mongoose.Schema({ _id: String, value: Number }));

async function reserve(count) {
    const counter = await Counter.findOneAndUpdate(
        { _id: "DEV" }, { $inc: { value: count } },
        { upsert: true, returnDocument: "after" }
    );
    return 100 + counter.value - count + 1;
}

async function nextIssueKey() {
    return "DEV-" + await reserve(1);
}

// Conditional writes allow concurrent deployments to safely backfill old issues.
async function backfillIssueKeys() {
    await Issue.init();
    const missing = { issueKey: { $exists: false } };
    const rows = Issue.find(missing).select("_id").sort({ _id: 1 }).lean().cursor();
    await rows.eachAsync(async batch => {
        const start = await reserve(batch.length);
        await Issue.bulkWrite(batch.map(({ _id }, i) => ({
            updateOne: {
                filter: { _id, ...missing },
                update: { $set: { issueKey: "DEV-" + (start + i) } },
                timestamps: false
            }
        })));
    }, { batchSize: 500 });
}

module.exports = { nextIssueKey, backfillIssueKeys };
