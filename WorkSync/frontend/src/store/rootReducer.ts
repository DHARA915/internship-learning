import { combineReducers } from '@reduxjs/toolkit';
import ui from './slices/ui.slice';
import employeeList from './slices/employee/employeeList.slice';
import employeeProfile from './slices/employee/employeeProfile.slice';
import contractList from './slices/payroll/contractList.slice';

export const rootReducer = combineReducers({ ui, employeeList, employeeProfile, contractList });
