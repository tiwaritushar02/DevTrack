const validName = value => typeof value === "string" &&
    value.trim().length > 0 && value.length <= 120 && !/[\p{Cc}]/u.test(value);

function validEmail(value) {
    if (typeof value !== "string" || value.length > 254) return false;
    const [local, domain, extra] = value.trim().split("@");
    return extra === undefined && local.length <= 64 &&
        /^[a-z0-9!#$%&'*+/=?^_`{|}~.-]+$/i.test(local) &&
        !/^\.|\.\.|\.$/.test(local) && !!domain?.includes(".") &&
        domain.split(".").every(label => /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/i.test(label));
}

const validPassword = value => typeof value === "string" &&
    value.trim().length >= 8 && Buffer.byteLength(value) <= 72;

module.exports = { validName, validEmail, validPassword };
