const { Schema, model } = require("mongoose");
const id = { type: Schema.Types.ObjectId, required: true };
const scope = { organisationId: id, projectId: id };

const connection = new Schema({
    ...scope, connectedBy: id,
    repositoryId: { type: Number, required: true, unique: true },
    installationId: { type: Number, required: true, index: true },
    fullName: { type: String, required: true }
}, { timestamps: true });
connection.index({ organisationId: 1, projectId: 1 });

const flow = new Schema({
    ...scope, userId: id, _id: String, verifier: String, fullName: String,
    expires: { type: Date, expires: 0 }
});

const delivery = new Schema({
    _id: String, lease: Date, done: Boolean
});

module.exports = {
    Connection: model("GithubConnection", connection),
    Flow: model("GithubFlow", flow),
    Delivery: model("GithubDelivery", delivery)
};
