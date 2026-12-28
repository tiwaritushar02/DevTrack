const assert = require("node:assert/strict");

const BASE_URL = "http://localhost:3000/api";

const request = async (
    method, path, token, body, expected = [200]
) => {
    const headers = {
        "Content-Type": "application/json"
    };

    if (token) {
        headers.Authorization = `Bearer ${token}`;
    }

    const res = await fetch(BASE_URL + path, {
        method,
        headers,
        body: body ? JSON.stringify(body) : undefined
    });

    const data = await res.json();

    assert(
        expected.includes(res.status),
        `${method} ${path}: ${res.status} - ${data.message}`
    );

    console.log(`PASS: ${method} ${path} (${res.status})`);

    return data;
};

const login = async (email, password) => {
    return await request("POST", "/auth/login", null, {
        email,
        password
    });
};

const testWorkflow = async () => {

    // Admin Login

    const admin = await login(
        "admin@devtrack.test",
        "DevTrackAdmin123!"
    );

    // Create Manager, Developer and Tester

    const employees = [
        {
            name: "Aman Sharma",
            email: "aman@example.com",
            password: "Aman12345",
            role: "manager"
        },
        {
            name: "Rahul Sharma",
            email: "rahul.test@example.com",
            password: "Rahul12345",
            role: "developer"
        },
        {
            name: "Priya Sharma",
            email: "priya@example.com",
            password: "Priya12345",
            role: "tester"
        }
    ];

    for (const employee of employees) {
        await request(
            "POST",
            "/users",
            admin.token,
            employee,
            [201, 409]
        );
    }

    const manager = await login(
        employees[0].email, employees[0].password
    );

    const developer = await login(
        employees[1].email, employees[1].password
    );

    const tester = await login(
        employees[2].email, employees[2].password
    );

    // Create Project

    const projectData = await request(
        "POST", "/projects", manager.token,
        { name: `Test Project ${Date.now()}` },
        [201]
    );

    const projectPath = `/projects/${projectData.project._id}`;

    // Verify Access Denied Before Membership

    await request(
        "GET", projectPath,
        developer.token, undefined, [404]
    );

    // Add Developer and Tester

    for (const employee of [developer, tester]) {
        await request(
            "POST",
            `${projectPath}/members`,
            manager.token,
            { userId: employee.user._id },
            [201]
        );
    }

    // Verify Developer Access

    await request(
        "GET", projectPath, developer.token
    );

    // Create Issue

    const issueData = await request(
        "POST", `${projectPath}/issues`, tester.token,
        {
            title: "Payment button not working",
            priority: "high"
        },
        [201]
    );

    const issuePath =
        `${projectPath}/issues/${issueData.issue._id}`;

    // Assign Issue

    await request(
        "PATCH", `${issuePath}/assign`, manager.token,
        { assignedTo: developer.user._id }
    );

    // Developer Resolves Issue

    await request(
        "PATCH", `${issuePath}/status`, developer.token,
        { status: "in_progress" }
    );

    await request(
        "PATCH", `${issuePath}/status`, developer.token,
        { status: "resolved" }
    );

    // Tester Closes Issue

    await request(
        "PATCH", `${issuePath}/status`, tester.token,
        { status: "closed" }
    );

    // Project Progress

    const progress = await request(
        "GET", `${projectPath}/progress`, manager.token
    );

    assert.equal(progress.progress, 100);

    // Add Comment

    await request(
        "POST", `${issuePath}/comments`, tester.token,
        { content: "Bug verified successfully." },
        [201]
    );

    // Get Notifications

    const notifications = await request(
        "GET", "/notifications", developer.token
    );

    assert(
        notifications.notifications.some(
            n => n.issueId === issueData.issue._id
        ),
        "Expected issue notification not found"
    );

    // Get Activity Logs

    const activity = await request(
        "GET", `${projectPath}/activity`, manager.token
    );

    assert(
        activity.activities.length >= 5,
        "Expected activity logs not found"
    );

    console.log("\nCORE WORKFLOW TESTS PASSED");
};

testWorkflow().catch(error => {
    console.error("TEST FAILED:", error.message);
    process.exitCode = 1;
});
