import { DATA_KEY, initialize, readJSON, saveJSON } from './storage.js';
export const classIdFor = s => `${s.department}:${s.semester}:${s.section}`;
export const requireValue = (condition, message) => { if (!condition) throw new Error(message); };
export const recipientNotifications = (items, id) => items.filter(n => n.recipientId === id);
const copy = value => structuredClone(value);
const now = () => new Date().toISOString();
export function createUniversityService({ storage, getUser, seeds, onChange = () => {} }) {
  const collections = ['attendance','assignments','submissions','notes','gatePasses','complaints','announcements','notifications'];
  const seed = { students: seeds.students, rooms: seeds.rooms, blocks: seeds.blocks, ...Object.fromEntries(collections.map(k => [k, []])) };
  const existingNotifications = readJSON(storage, 'uv_notifications', []);
  seed.notifications = Array.isArray(existingNotifications) ? existingNotifications.map(n=>({...n,recipientId:n.recipientId || 'STU001'})) : [];
  initialize(storage, seed);
  const state = () => {
    const d = readJSON(storage, DATA_KEY)?.data;
    requireValue(d && [...collections,'students','rooms','blocks'].every(k => Array.isArray(d[k])), 'Invalid shared data; restore manually.');
    return d;
  };
  const user = () => { const u = getUser(); requireValue(u && ['student','faculty','warden'].includes(u.role), 'Sign in first.'); return u; };
  const role = value => requireValue(user().role === value, `Requires ${value} role.`);
  const find = (d,k,id) => { const item = d[k].find(x => x.id === id); requireValue(item, `Unknown ${k} reference.`); return item; };
  const facultyScope = (d, data) => {
    role('faculty'); requireValue(user().id === 'FAC001', 'Faculty mapping unavailable.');
    requireValue(seeds.subjects.some(s => s.code === data.subjectId && s.faculty === 'Dr. Priya Nair'), 'Subject outside faculty scope.');
    requireValue(d.students.some(s => classIdFor(s) === data.classId && s.department === 'Computer Science' && Number(s.semester) === 6), 'Class outside faculty scope.');
  };
  const hostelScope = id => { role('warden'); requireValue(user().id === 'WAR001' && id === 'alpha', 'Hostel outside warden scope.'); };
  const ownStudent = id => { role('student'); requireValue(user().id === id, 'Student ownership required.'); };
  const resident = (d,id) => {
    const s = find(d,'students',id); const room = d.rooms.find(x => x.id === s.roomId || x.roomNumber === s.hostelRoom);
    requireValue(room, 'Unresolved room allocation; reconcile before use.'); return { s, room };
  };
  const notify = (d, recipients, event, record) => {
    for (const recipientId of new Set(recipients)) d.notifications.push({ id: crypto.randomUUID(), recipientId, title: event, message: record.title || record.reason || record.description || event, entityId: record.id, isRead: false, timestamp: now(), icon: 'Bell' });
  };
  const mutate = (workflow, fn) => {
    try {
      user(); requireValue(!workflow || readJSON(storage,'uv_shared_cutover',{})[workflow] === true, `Workflow ${workflow} awaits coordinated Student cutover.`);
      const d = copy(state()); const result = fn(d);
      saveJSON(storage,DATA_KEY,{version:2,data:d}); onChange();
      return {success:true,data:copy(result ?? null)};
    } catch(e) { return {success:false,error:e.message}; }
  };
  const list = fn => { try { user(); return copy(fn(state())); } catch { return []; } };
  const add = (d,k,data) => { const record = {...data,id:crypto.randomUUID(),createdAt:now(),updatedAt:now()}; d[k].push(record); return record; };
  const audience = (d,a) => a.audience === 'all' ? [...d.students.map(s=>s.id),'FAC001','WAR001'] : a.audience === 'student' ? d.students.map(s=>s.id) : a.audience === 'faculty' ? ['FAC001'] : ['WAR001'];
  const api = {
    getStudents: () => list(d => user().role === 'student' ? d.students.filter(s=>s.id===user().id) : user().role==='faculty' ? d.students.filter(s=>s.department==='Computer Science' && Number(s.semester)===6) : d.students.filter(s=>d.rooms.some(r=>r.blockId==='alpha' && (r.id===s.roomId || r.roomNumber===s.hostelRoom)))),
    getFacultyClasses: () => list(d => {role('faculty'); return [...new Set(d.students.filter(s=>s.department==='Computer Science' && Number(s.semester)===6).map(classIdFor))];}),
    getFacultySubjects: () => list(() => {role('faculty'); return seeds.subjects.filter(s=>s.faculty==='Dr. Priya Nair');}),
    getClassStudents: classId => api.getStudents().filter(s=>classIdFor(s)===classId),
    getStudentAttendance: id => list(d=>{if(user().role==='student') ownStudent(id);else role('faculty'); return d.attendance.filter(a=>a.studentId===id && (user().role==='student'||a.facultyId===user().id));}),
    markAttendance: records => mutate('attendance',d=>{
      requireValue(Array.isArray(records)&&records.length,'Attendance records required.'); const seen=new Set();
      return records.map(a=>{facultyScope(d,a); const s=find(d,'students',a.studentId);requireValue(classIdFor(s)===a.classId,'Student outside class.');
        requireValue(/^\d{4}-\d{2}-\d{2}$/.test(a.date)&&!isNaN(Date.parse(a.date))&&a.date<=now().slice(0,10),'Invalid attendance date.');
        requireValue(['present','absent','late','excused'].includes(a.status),'Invalid attendance status.');
        const key=[a.studentId,a.classId,a.subjectId,a.date].join('|');requireValue(!seen.has(key),'Duplicate batch record.');seen.add(key);
        const existing=d.attendance.find(x=>[x.studentId,x.classId,x.subjectId,x.date].join('|')===key);
        if(existing){requireValue(a.correctionReason?.trim()&&existing.facultyId===user().id,'Correction reason and owner required.');existing.history=[...(existing.history||[]),{status:existing.status,updatedAt:existing.updatedAt}];Object.assign(existing,{status:a.status,correctionReason:a.correctionReason,updatedAt:now()});return existing;}
        return add(d,'attendance',{studentId:a.studentId,classId:a.classId,subjectId:a.subjectId,date:a.date,status:a.status,facultyId:user().id});});}),
    getStudentAssignments: id => list(d=>{ownStudent(id);const s=find(d,'students',id);return d.assignments.filter(a=>a.classId===classIdFor(s)&&a.status!=='draft');}),
    getFacultyAssignments: () => list(d=>{role('faculty');return d.assignments.filter(a=>a.facultyId===user().id);}),
    submitAssignment: data => mutate('assignments',d=>{role('student');const a=find(d,'assignments',data.assignmentId);const s=find(d,'students',user().id);requireValue(a.status==='published'&&a.classId===classIdFor(s)&&Date.parse(a.dueAt)>=Date.now(),'Assignment unavailable or overdue.');requireValue(!d.submissions.some(x=>x.assignmentId===a.id&&x.studentId===s.id),'Duplicate submission.');requireValue(typeof data.contentUrl==='string'&&/^https?:\/\//.test(data.contentUrl),'HTTP(S) content URL required.');const result=add(d,'submissions',{assignmentId:a.id,studentId:s.id,contentUrl:data.contentUrl,status:'submitted',submittedAt:now(),grade:null,feedback:'',gradedBy:null,gradedAt:null});notify(d,[a.facultyId],'Assignment submitted',result);return result;}),
    getSubmissions: id => list(d=>{const a=find(d,'assignments',id);role('faculty');requireValue(a.facultyId===user().id,'Not assignment owner.');return d.submissions.filter(s=>s.assignmentId===id);}),
    getStudentSubmissions: id => list(d=>{ownStudent(id);return d.submissions.filter(s=>s.studentId===id);}),
    evaluateSubmission: (id,data) => mutate('assignments',d=>{role('faculty');const s=find(d,'submissions',id),a=find(d,'assignments',s.assignmentId);requireValue(a.facultyId===user().id,'Not assignment owner.');requireValue(Number.isFinite(data.grade)&&data.grade>=0&&data.grade<=a.maxMarks,'Invalid marks.');Object.assign(s,{grade:data.grade,feedback:String(data.feedback||''),status:'graded',gradedBy:user().id,gradedAt:now()});notify(d,[s.studentId],'Submission evaluated',s);return s;}),
    getNotes: () => list(d=>d.notes.filter(n=>user().role==='faculty'?n.facultyId===user().id:user().role==='student'&&n.classId===classIdFor(find(d,'students',user().id)))),
    getHostelBlocks: () => list(d=>user().role==='warden'?d.blocks.filter(b=>b.id==='alpha'):user().role==='student'?d.blocks.filter(b=>b.id===resident(d,user().id).room.blockId):[]),
    getRooms: () => list(d=>user().role==='warden'?d.rooms.filter(r=>r.blockId==='alpha'):user().role==='student'?[resident(d,user().id).room]:[]),
    getResidents: () => api.getStudents(),
    allocateRoom: (studentId,roomId) => mutate('rooms',d=>{const target=find(d,'rooms',roomId);hostelScope(target.blockId);const {s,room}=resident(d,studentId);hostelScope(room.blockId);requireValue(target.id!==room.id,'Already allocated.');requireValue(target.occupiedBeds<target.capacity,'Room is full.');requireValue(room.occupiedBeds>0,'Inconsistent existing occupancy.');requireValue(d.students.filter(x=>x.roomId===room.id||x.hostelRoom===room.roomNumber).length<=room.occupiedBeds,'Inconsistent room allocation.');room.occupiedBeds--;target.occupiedBeds++;s.roomId=target.id;s.hostelRoom=target.roomNumber;return s;}),
    getStudentGatePasses: id => list(d=>{ownStudent(id);return d.gatePasses.filter(x=>x.studentId===id);}),
    getPendingGatePasses: () => list(d=>{hostelScope('alpha');return d.gatePasses.filter(x=>x.hostelId==='alpha'&&x.status==='pending');}),
    getStudentComplaints: id => list(d=>{ownStudent(id);return d.complaints.filter(x=>x.studentId===id);}),
    getHostelComplaints: () => list(d=>{hostelScope('alpha');return d.complaints.filter(x=>x.hostelId==='alpha');}),
    getAnnouncements: () => list(d=>d.announcements.filter(a=>audience(d,a).includes(user().id))),
    getNotifications: () => list(d=>recipientNotifications(d.notifications,user().id)),
    changeNotifications: (operation,id) => {try{const d=copy(state());const uid=user().id;d.notifications=d.notifications.filter(n=>!(operation==='clear'&&n.recipientId===uid));for(const n of d.notifications)if(n.recipientId===uid&&(operation==='all'||n.id===id))n.isRead=true;saveJSON(storage,DATA_KEY,{version:2,data:d});onChange();return {success:true,data:null};}catch(e){return {success:false,error:e.message};}},
    addNotification: data => mutate(null,d=>add(d,'notifications',{title:String(data.title||'Notification'),message:String(data.message||''),recipientId:user().id,isRead:false,timestamp:now()})),
  };
  for(const [singular,key] of [['Assignment','assignments'],['Note','notes'],['Announcement','announcements']]){
    const validate=(d,data)=>{requireValue(typeof data.title==='string'&&data.title.trim(),'Title required.');if(key==='announcements'){requireValue(['faculty','warden'].includes(user().role),'Staff only.');requireValue(['all','student','faculty','warden'].includes(data.audience),'Invalid audience.');}else facultyScope(d,data);
      if(key==='assignments')requireValue(['draft','published','closed'].includes(data.status)&&Number.isFinite(data.maxMarks)&&data.maxMarks>0&&Number.isFinite(Date.parse(data.dueAt)),'Invalid assignment status, marks or deadline.');};
    const fields=key==='announcements'?['title','description','audience']:key==='notes'?['title','description','classId','subjectId','contentUrl']:['title','description','classId','subjectId','dueAt','maxMarks','status'];
    const pick=data=>Object.fromEntries(fields.filter(k=>data[k]!==undefined).map(k=>[k,data[k]]));
    api[key==='announcements'?'publishAnnouncement':`create${singular}`]=data=>mutate(key,d=>{const clean=pick(data);validate(d,clean);const a=add(d,key,{...clean,facultyId:user().id,authorId:user().id});if(key!=='notes'&&(key==='announcements'||a.status==='published'))notify(d,key==='announcements'?audience(d,a):d.students.filter(s=>classIdFor(s)===a.classId).map(s=>s.id),`${singular} published`,a);return a;});
    api[`update${singular}`]=(id,data)=>mutate(key,d=>{const a=find(d,key,id);requireValue(a.authorId===user().id,'Not owner.');const next={...a,...pick(data)};validate(d,next);if(key==='assignments'&&d.submissions.some(s=>s.assignmentId===id))requireValue(next.classId===a.classId&&next.subjectId===a.subjectId&&next.maxMarks===a.maxMarks,'Cannot change scope or marks after submission.');const publish=key==='assignments'&&a.status!=='published'&&next.status==='published';Object.assign(a,next,{updatedAt:now()});if(publish)notify(d,d.students.filter(s=>classIdFor(s)===a.classId).map(s=>s.id),'Assignment published',a);return a;});
    api[`delete${singular}`]=id=>mutate(key,d=>{const a=find(d,key,id);requireValue(a.authorId===user().id,'Not owner.');if(key==='assignments')requireValue(!d.submissions.some(s=>s.assignmentId===id),'Assignment has submissions.');d[key]=d[key].filter(x=>x.id!==id);return a;});
  }
  for(const [name,key] of [['GatePass','gatePasses'],['Complaint','complaints']]){
    api[`create${name}`]=data=>mutate(key,d=>{role('student');const {room}=resident(d,user().id);requireValue(typeof data.description==='string'||typeof data.reason==='string','Description or reason required.');if(key==='gatePasses')requireValue(Date.parse(data.departureAt)>Date.now()&&Date.parse(data.returnAt)>Date.parse(data.departureAt),'Invalid travel times.');const a=add(d,key,{studentId:user().id,hostelId:room.blockId,roomId:room.id,title:String(data.title||name),description:String(data.description||''),reason:String(data.reason||''),category:String(data.category||''),destination:String(data.destination||''),departureAt:data.departureAt,returnAt:data.returnAt,status:key==='gatePasses'?'pending':'open'});if(room.blockId==='alpha')notify(d,['WAR001'],`${name} requested`,a);return a;});
    api[`update${name}Status`]=(id,status,remarks='')=>mutate(key,d=>{const a=find(d,key,id);hostelScope(a.hostelId);const transitions=key==='gatePasses'?{pending:['approved','rejected'],approved:['returned']}:{open:['in_progress'],in_progress:['resolved'],resolved:['closed']};requireValue(transitions[a.status]?.includes(status),'Invalid status transition.');requireValue(typeof remarks==='string'&&remarks.trim(),'Decision remarks required.');Object.assign(a,{status,reviewedBy:user().id,reviewedAt:now(),remarks,updatedAt:now(),...(status==='resolved'?{resolution:remarks,resolvedAt:now()}:{} )});notify(d,[a.studentId],`${name} ${status}`,a);return a;});
  }
  api.cancelGatePass=id=>mutate('gatePasses',d=>{const a=find(d,'gatePasses',id);ownStudent(a.studentId);requireValue(a.status==='pending','Only pending passes can be cancelled.');a.status='cancelled';return a;});
  api.updateComplaint=(id,data)=>mutate('complaints',d=>{const a=find(d,'complaints',id);ownStudent(a.studentId);requireValue(a.status==='open','Only open complaints can be edited.');requireValue(typeof data.description==='string'&&data.description.trim(),'Description required.');a.description=data.description;a.updatedAt=now();return a;});
  api.deleteComplaint=id=>mutate('complaints',d=>{const a=find(d,'complaints',id);ownStudent(a.studentId);requireValue(a.status==='open','Only open complaints can be deleted.');d.complaints=d.complaints.filter(x=>x.id!==id);return a;});
  return api;
}
