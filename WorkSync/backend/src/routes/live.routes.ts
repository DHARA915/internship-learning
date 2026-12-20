import { Router } from 'express';
import { PERMISSION_KEYS } from '../permissions/index.js';
import { loadAccess } from '../middlewares/authorize.js';
import { accessService } from '../services/access/access.service.js';
import { LIVE_TOPICS, liveEvents } from '../utils/liveEvents.js';

/** The permission that lets someone follow each topic (the same one its list needs). */
export const TOPIC_PERMISSION: Record<string, string | string[]> = {
  [LIVE_TOPICS.shiftRequests]: PERMISSION_KEYS.shiftRequest.view,
  [LIVE_TOPICS.workTypeRequests]: PERMISSION_KEYS.workTypeRequest.view,
  [LIVE_TOPICS.documentRequests]: PERMISSION_KEYS.documentRequest.view,
  [LIVE_TOPICS.policies]: PERMISSION_KEYS.policy.view,
  [LIVE_TOPICS.rotatingShifts]: PERMISSION_KEYS.rotatingShift.view,
  [LIVE_TOPICS.rotatingWorkTypes]: PERMISSION_KEYS.rotatingWorkType.view,
  [LIVE_TOPICS.shiftRoster]: PERMISSION_KEYS.shiftRoster.view,
  [LIVE_TOPICS.attendance]: PERMISSION_KEYS.attendanceActivity.view,
  // Anyone who sees an Assets screen follows it: HR through the lists, everyone else through My Assets.
  [LIVE_TOPICS.assets]: [PERMISSION_KEYS.assetCategory.view, PERMISSION_KEYS.myAsset.view, PERMISSION_KEYS.assetHistory.view, PERMISSION_KEYS.assetDashboard.view],
  // Recruitment screens: HR through the configuration and list views, a reporting manager through their own Candidates and Pipeline views.
  [LIVE_TOPICS.recruitment]: [
    PERMISSION_KEYS.recruitmentConfig.view, PERMISSION_KEYS.skillZone.view, PERMISSION_KEYS.openJob.view, PERMISSION_KEYS.recruitment.view,
    PERMISSION_KEYS.candidate.view, PERMISSION_KEYS.recruitmentPipeline.view,
  ],
  // Payroll screens: the lists and settings for HR, Payslips for everyone who may see their own.
  [LIVE_TOPICS.payroll]: [
    PERMISSION_KEYS.contract.view, PERMISSION_KEYS.salaryComponent.view, PERMISSION_KEYS.salaryStructure.view, PERMISSION_KEYS.payrollSetting.view, PERMISSION_KEYS.payslip.view, PERMISSION_KEYS.payrollDashboard.view,
  ],
  // Project screens: every role's grant includes project.view at minimum, so this alone covers every Project submodule's viewers.
  [LIVE_TOPICS.project]: PERMISSION_KEYS.project.view,
};

/** GET /api/live?topics=a,b,c — one live-update stream for everything the open page follows. Topics the user may not view are left out. */
export const liveRouter = Router();
liveRouter.get('/', liveEvents.streamMany(async (req) => {
  const access = await loadAccess(req);
  const asked = String(req.query.topics ?? '').split(',').map((topic) => topic.trim()).filter((topic) => topic in TOPIC_PERMISSION);
  return asked.filter((text) => [TOPIC_PERMISSION[text]!].flat().some((key) => accessService.can(access, key)));
}));
