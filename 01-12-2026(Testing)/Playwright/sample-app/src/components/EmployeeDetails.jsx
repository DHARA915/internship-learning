
import { useState } from 'react';

function EmployeeDetails({ onBack }) {
  const [department, setDepartment] = useState('');
  const [skills, setSkills] = useState([]);
  const [employment, setEmployment] = useState('');
  const [joiningDate, setJoiningDate] = useState('');

  const handleSkillChange = (e) => {
    const skill = e.target.value;

    if (e.target.checked) {
      setSkills([...skills, skill]);
    } else {
      setSkills(skills.filter((item) => item !== skill));
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    alert('Employee details submitted successfully');
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-100">
      <form
        onSubmit={handleSubmit}
        className="bg-white p-8 rounded-xl shadow-lg w-96"
      >
        <h1 className="text-2xl font-bold text-center mb-6">
          Employee Details
        </h1>

        {/* Department Dropdown */}
        <label htmlFor="department">Department</label>

        <select
          id="department"
          value={department}
          onChange={(e) => setDepartment(e.target.value)}
          className="border p-2 w-full rounded mb-4"
        >
          <option value="">Select Department</option>
          <option value="IT">IT</option>
          <option value="HR">HR</option>
          <option value="Finance">Finance</option>
        </select>

        {/* Skills Checkboxes */}
        <p className="font-medium mb-2">Skills</p>

        {['React', 'Node.js', 'SQL'].map((skill) => (
          <label key={skill} className="block">
            <input
              type="checkbox"
              value={skill}
              checked={skills.includes(skill)}
              onChange={handleSkillChange}
            />{' '}
            {skill}
          </label>
        ))}

        {/* Employment Radio Buttons */}
        <p className="font-medium mt-4 mb-2">Employment Type</p>

        {['Full-time', 'Part-time'].map((type) => (
          <label key={type} className="block">
            <input
              type="radio"
              name="employment"
              value={type}
              checked={employment === type}
              onChange={(e) => setEmployment(e.target.value)}
            />{' '}
            {type}
          </label>
        ))}

        {/* Date Picker */}
        <label htmlFor="joining-date" className="block mt-4">
          Joining Date
        </label>

        <input
          id="joining-date"
          type="date"
          value={joiningDate}
          onChange={(e) => setJoiningDate(e.target.value)}
          className="border p-2 w-full rounded mb-4"
        />

        <button
          type="submit"
          className="bg-blue-600 text-white w-full py-2 rounded"
        >
          Submit
        </button>

        <button
          type="button"
          onClick={onBack}
          className="text-blue-600 w-full mt-3"
        >
          Back to Login
        </button>
      </form>
    </div>
  );
}

export default EmployeeDetails;
