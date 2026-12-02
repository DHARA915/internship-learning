import { Navigate, Route, Routes } from 'react-router-dom';
import Layout from './components/Layout';
import EmployeeList from './pages/EmployeeList';
import EmployeeForm from './pages/EmployeeForm';
import EmployeeView from './pages/EmployeeView';
import MasterList from './pages/MasterList';

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route path="/" element={<Navigate to="/operations/employees" replace />} />
        <Route path="/operations/employees" element={<EmployeeList />} />
        <Route path="/operations/employees/new" element={<EmployeeForm />} />
        <Route path="/operations/employees/:id" element={<EmployeeView />} />
        <Route path="/operations/employees/:id/edit" element={<EmployeeForm />} />
        <Route path="/operations/departments" element={<MasterList kind="departments" />} />
        <Route path="/operations/designations" element={<MasterList kind="designations" />} />
        <Route path="/operations/locations" element={<MasterList kind="locations" />} />
        <Route path="*" element={<Navigate to="/operations/employees" replace />} />
      </Route>
    </Routes>
  );
}
