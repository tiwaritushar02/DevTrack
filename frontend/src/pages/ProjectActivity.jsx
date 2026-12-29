import { useState, useEffect } from "react";
import { useParams } from "react-router-dom";

import { useAuth } from "../context/AuthContext";
import { apiRequest } from "../services/api";

function ProjectActivity() {

    const { projectId } = useParams();
    const { token } = useAuth();

    const [project, setProject] = useState(null);
    const [progressData, setProgressData] = useState(null);
    const [activities, setActivities] = useState([]);

    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    const path = `/projects/${projectId}`;


    useEffect(() => {

        let active = true;

        const fetchData = async () => {

            setLoading(true);
            setError("");

            try {

                const [projectData, progress, activityData] =
                    await Promise.all([

                        apiRequest(path, { token }),

                        apiRequest(`${path}/progress`, {
                            token
                        }),

                        apiRequest(`${path}/activity`, {
                            token
                        })

                    ]);

                if (active) {
                    setProject(projectData.project);
                    setProgressData(progress);
                    setActivities(activityData.activities);
                }

            } catch (error) {

                if (active) {
                    setError(error.message);
                }

            } finally {

                if (active) {
                    setLoading(false);
                }
            }
        };

        fetchData();

        return () => {
            active = false;
        };

    }, [path, token]);


    if (loading) {
        return <p>Loading project data...</p>;
    }

    if (error) {
        return <p>{error}</p>;
    }


    return (
        <div className="project-activity">

            <h1>{project?.name}</h1>

            <h2>Project Progress</h2>

            <h3>{progressData?.progress}%</h3>

            <progress aria-label="Project completion"
                value={progressData?.progress || 0}
                max="100"
            />

            <p>Total Issues: {progressData?.totalIssues}</p>

            <p>Closed Issues: {progressData?.closedIssues}</p>

            <h2>Recent Activity</h2>

            {!activities.length && <p>No activity recorded yet.</p>}

            {activities.map(activity => (

                <div className="activity" key={activity._id}>

                    <strong>
                        {activity.github ? "GitHub · @" + activity.github.actor : activity.actorId?.name || "Unknown User"}
                    </strong>

                    <p>{activity.action.replaceAll("_", " ")}</p>

                    <p>{activity.message}</p>

                    <small>
                        {new Date(
                            activity.createdAt
                        ).toLocaleString()}
                    </small>

                </div>

            ))}

        </div>
    );
}

export default ProjectActivity;