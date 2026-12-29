import { useState, useEffect, useRef } from "react";
import { useAuth } from "../context/AuthContext";
import { apiRequest } from "../services/api";

const API_URL = import.meta.env.VITE_API_URL;


function ScreenshotPreview({ path, token, filename }) {

    const [imageUrl, setImageUrl] = useState(null);
    const [error, setError] = useState("");

    useEffect(() => {

        const controller = new AbortController();

        let objectUrl;
        let active = true;

        const fetchImage = async () => {

            try {

                const response = await fetch(`${API_URL}${path}`, {
                    headers: {
                        Authorization: `Bearer ${token}`
                    },
                    signal: controller.signal
                });

                if (!response.ok) {
                    throw new Error("Unable to retrieve image");
                }

                const blob = await response.blob();

                if (active) {
                    objectUrl = URL.createObjectURL(blob);
                    setImageUrl(objectUrl);
                }

            } catch (error) {

                if (active && error.name !== "AbortError") {
                    setError(error.message);
                }
            }
        };

        fetchImage();

        return () => {

            active = false;
            controller.abort();

            if (objectUrl) {
                URL.revokeObjectURL(objectUrl);
            }
        };

    }, [path, token]);


    if (error) {
        return <p>{error}</p>;
    }

    if (!imageUrl) {
        return <p>Loading screenshot...</p>;
    }

    return (
        <img
            src={imageUrl}
            alt={filename}
            style={{ maxWidth: "100%" }}
        />
    );
}


function IssueAttachments({ issuePath, isArchived, onUploaded }) {

    const { token } = useAuth();

    const [attachments, setAttachments] = useState([]);
    const [file, setFile] = useState(null);

    const [selectedAttachment, setSelectedAttachment] =
        useState(null);

    const [refresh, setRefresh] = useState(0);

    const [loading, setLoading] = useState(true);
    const [uploading, setUploading] = useState(false);
    const [error, setError] = useState("");

    const fileInputRef = useRef(null);


    // Retrieve Attachments

    useEffect(() => {

        let active = true;

        const fetchAttachments = async () => {

            setLoading(true);

            try {

                const data = await apiRequest(
                    `${issuePath}/attachments`,
                    { token }
                );

                if (active) {
                    setAttachments(data.attachments);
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

        fetchAttachments();

        return () => {
            active = false;
        };

    }, [issuePath, token, refresh]);


    // Upload Screenshot

    const handleUpload = async (e) => {

        e.preventDefault();

        if (!file) {
            return;
        }

        if (file.size > 5 * 1024 * 1024) {
            setError("Maximum file size is 5 MB");
            return;
        }

        if (!["image/png", "image/jpeg"].includes(file.type)) {
            setError("Only PNG and JPEG files are allowed");
            return;
        }

        setError("");
        setUploading(true);

        try {

            const formData = new FormData();

            formData.append("screenshot", file);

            const response = await fetch(
                `${API_URL}${issuePath}/attachments`,
                {
                    method: "POST",
                    headers: {
                        Authorization: `Bearer ${token}`
                    },
                    body: formData
                }
            );

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.message || "Upload failed");
            }

            setFile(null);

            if (fileInputRef.current) {
                fileInputRef.current.value = "";
            }

            onUploaded?.();
            setRefresh(previous => previous + 1);

        } catch (error) {

            setError(error.message);

        } finally {

            setUploading(false);
        }
    };


    return (
        <section className="issue-attachments">

            <h2>Screenshots ({attachments.length})</h2>

            {error && <p>{error}</p>}

            {!isArchived && (

                <form onSubmit={handleUpload}>

                    <input
                        ref={fileInputRef}
                        type="file"
                        accept="image/png,image/jpeg"
                        onChange={e =>
                            setFile(e.target.files[0] || null)
                        }
                    />

                    <button
                        type="submit"
                        disabled={!file || uploading}
                    >
                        {uploading
                            ? "Uploading..."
                            : "Upload Screenshot"}
                    </button>

                </form>
            )}

            {loading && <p>Loading screenshots...</p>}

            {attachments.map(attachment => (

                <div key={attachment._id}>

                    <p>{attachment.originalName}</p>

                    <button
                        onClick={() =>
                            setSelectedAttachment(attachment)
                        }
                    >
                        View Screenshot
                    </button>

                </div>

            ))}

            {selectedAttachment && (

                <div className="screenshot-preview">

                    <button
                        onClick={() =>
                            setSelectedAttachment(null)
                        }
                    >
                        Close Preview
                    </button>

                    <ScreenshotPreview
                        key={selectedAttachment._id}
                        path={`${issuePath}/attachments/${selectedAttachment._id}`}
                        token={token}
                        filename={selectedAttachment.originalName}
                    />

                </div>

            )}

        </section>
    );
}

export default IssueAttachments;