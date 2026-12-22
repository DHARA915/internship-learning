
import { useState } from 'react';

export default function FileManagement({ onBack }) {
  const [selectedFile, setSelectedFile] = useState(null);
  const [message, setMessage] = useState('');

  // Select a file
  const handleFileChange = (event) => {
    setSelectedFile(event.target.files?.[0] ?? null);
    setMessage('');
  };

  // Upload selected file (demo only - no backend)
  const handleUpload = () => {
    if (!selectedFile) {
      setMessage('Please select a file first.');
      return;
    }

    setMessage('File uploaded successfully!');
  };

  // Download a sample file
  const handleDownload = () => {
    const content = 'This is a sample file downloaded using Playwright.';

    const blob = new Blob([content], {
      type: 'text/plain',
    });

    const url = URL.createObjectURL(blob);

    const link = document.createElement('a');
    link.href = url;
    link.download = 'sample.txt';

    document.body.appendChild(link);
    link.click();
    link.remove();

    // Release the temporary URL after the download starts.
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <div className="min-h-screen bg-gray-100 p-6">
      <div className="mx-auto max-w-lg rounded-xl bg-white p-8 shadow">
        <h1 className="mb-6 text-2xl font-bold">
          File Management
        </h1>

        {/* File Upload */}
        <div className="mb-6">
          <label
            htmlFor="file-upload"
            className="mb-2 block font-medium"
          >
            Upload File
          </label>

          <input
            id="file-upload"
            type="file"
            onChange={handleFileChange}
            className="w-full rounded border p-2"
          />

          {selectedFile && (
            <p className="mt-2 text-sm text-gray-600">
              Selected file: {selectedFile.name}
            </p>
          )}

          <button
            type="button"
            onClick={handleUpload}
            className="mt-4 rounded bg-blue-600 px-4 py-2 text-white"
          >
            Upload File
          </button>
        </div>

        {/* Download */}
        <div className="mb-6 border-t pt-6">
          <h2 className="mb-3 font-semibold">
            Download Sample File
          </h2>

          <button
            type="button"
            onClick={handleDownload}
            className="rounded bg-green-600 px-4 py-2 text-white"
          >
            Download Sample File
          </button>
        </div>

        {/* Message */}
        {message && (
          <p role="status" className="mb-4 text-sm text-blue-600">
            {message}
          </p>
        )}

        <button
          type="button"
          onClick={onBack}
          className="text-gray-600 underline"
        >
          Back to Login
        </button>
      </div>
    </div>
  );
}
