/* Acadly — core application logic
   Data is stored locally in this browser using localStorage. */
const STORAGE_KEYS = {
  assignments: "acadly_assignments_v1",
  tests: "acadly_tests_v1",
  reminders: "acadly_reminders_v1"
};

let assignments = loadData(STORAGE_KEYS.assignments, []);
let tests = loadData(STORAGE_KEYS.tests, []);
let reminders = loadData(STORAGE_KEYS.reminders, []);
let activeReminderFilter = "all";
let toastTimer;

const $ = (id) => document.getElementById(id);
const todayISO = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`;
};
function loadData(key, fallback) {
  try { return JSON.parse(localStorage.getItem(key)) || fallback; }
  catch (error) { console.warn("Could not read saved data:", error); return fallback; }
}
function saveData() {
  localStorage.setItem(STORAGE_KEYS.assignments, JSON.stringify(assignments));
  localStorage.setItem(STORAGE_KEYS.tests, JSON.stringify(tests));
  localStorage.setItem(STORAGE_KEYS.reminders, JSON.stringify(reminders));
}
function escapeHTML(value="") {
  return String(value).replace(/[&<>"']/g, char => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[char]));
}
function dateTime(date, time="23:59") { return new Date(`${date}T${time || "23:59"}:00`); }
function formatDate(date) {
  if (!date) return "No date";
  return new Date(`${date}T12:00:00`).toLocaleDateString("en-IN",{day:"numeric",month:"short",year:"numeric"});
}
function formatDateTime(date,time) {
  const d = dateTime(date,time);
  return d.toLocaleString("en-IN",{day:"numeric",month:"short",hour:"numeric",minute:"2-digit"});
}
function isOverdue(item) {
  return !item.completed && dateTime(item.dueDate,item.dueTime) < new Date();
}
function daysUntil(date) {
  const start = new Date(); start.setHours(0,0,0,0);
  const end = new Date(`${date}T00:00:00`);
  return Math.ceil((end-start)/86400000);
}
function relativeDue(date) {
  const days = daysUntil(date);
  if (days < 0) return `${Math.abs(days)} day${Math.abs(days)===1?"":"s"} overdue`;
  if (days === 0) return "Due today";
  if (days === 1) return "Due tomorrow";
  return `In ${days} days`;
}
function showToast(message) {
  const toast = $("toast"); toast.textContent = message; toast.classList.add("show");
  clearTimeout(toastTimer); toastTimer = setTimeout(()=>toast.classList.remove("show"),2600);
}
function makeId() { return `${Date.now()}-${Math.random().toString(16).slice(2,8)}`; }

function navigate(view) {
  document.querySelectorAll(".view").forEach(section => section.classList.toggle("active",section.id===`view-${view}`));
  document.querySelectorAll(".nav-item").forEach(button => button.classList.toggle("active",button.dataset.view===view));
  const labels = {dashboard:"Overview",assignments:"Assignments",tests:"Tests & exams",reminders:"Reminders",progress:"My progress"};
  $("breadcrumbCurrent").textContent = labels[view] || "Overview";
  $("sidebar").classList.remove("open");
  if (view === "reminders") renderReminders();
  window.scrollTo({top:0,behavior:"smooth"});
}
document.querySelectorAll(".nav-item").forEach(button=>button.addEventListener("click",()=>navigate(button.dataset.view)));
document.querySelectorAll("[data-go]").forEach(button=>button.addEventListener("click",()=>navigate(button.dataset.go)));
$("headerBell").addEventListener("click",()=>navigate("reminders"));
$("mobileMenu").addEventListener("click",()=>$("sidebar").classList.toggle("open"));

function openModal(kind, item=null) {
  const isTest = kind === "test";
  const modal = $(isTest ? "testModal" : "taskModal");
  const form = $(isTest ? "testForm" : "taskForm");
  form.reset();
  if (isTest) {
    $("testId").value = item?.id || "";
    $("testTitle").value = item?.title || "";
    $("testSubject").value = item?.subject || "";
    $("testDate").value = item?.testDate || "";
    $("testTime").value = item?.testTime || "10:00";
    $("testReminder").value = String(item?.reminderDays ?? 1);
    $("testNotes").value = item?.notes || "";
    $("testModalTitle").textContent = item ? "Edit test or exam" : "Add test or exam";
  } else {
    $("taskId").value = item?.id || "";
    $("taskTitle").value = item?.title || "";
    $("taskSubject").value = item?.subject || "";
    $("taskDate").value = item?.dueDate || "";
    $("taskTime").value = item?.dueTime || "23:59";
    $("taskPriority").value = item?.priority || "Medium";
    $("taskDescription").value = item?.description || "";
    $("taskReminder").value = String(item?.reminderDays ?? 1);
    $("modalTitle").textContent = item ? "Edit assignment" : "Add assignment";
  }
  modal.classList.remove("hidden");
  setTimeout(()=>$(isTest?"testTitle":"taskTitle").focus(),50);
}
function closeModal(id) { $(id).classList.add("hidden"); }
$("addAssignment").addEventListener("click",()=>openModal("assignment"));
$("quickAdd").addEventListener("click",()=>openModal("assignment"));
$("addTest").addEventListener("click",()=>openModal("test"));
$("closeModal").addEventListener("click",()=>closeModal("taskModal"));
$("cancelTask").addEventListener("click",()=>closeModal("taskModal"));
$("closeTestModal").addEventListener("click",()=>closeModal("testModal"));
$("cancelTest").addEventListener("click",()=>closeModal("testModal"));
document.querySelectorAll(".modal-backdrop").forEach(backdrop=>backdrop.addEventListener("click",e=>{if(e.target===backdrop)backdrop.classList.add("hidden");}));
document.addEventListener("keydown",e=>{if(e.key==="Escape"){closeModal("taskModal");closeModal("testModal");}});

$("taskForm").addEventListener("submit",e=>{
  e.preventDefault();
  const id=$("taskId").value;
  const old=assignments.find(item=>item.id===id);
  const item={
    id:id||makeId(), title:$("taskTitle").value.trim(), subject:$("taskSubject").value.trim(),
    dueDate:$("taskDate").value, dueTime:$("taskTime").value||"23:59",
    priority:$("taskPriority").value, description:$("taskDescription").value.trim(),
    reminderDays:Number($("taskReminder").value), completed:old?.completed||false, createdAt:old?.createdAt||new Date().toISOString()
  };
  if(dateTime(item.dueDate,item.dueTime)<new Date() && !old?.completed){showToast("Choose a future deadline, or mark this task completed.");return;}
  if(old) assignments=assignments.map(task=>task.id===id?item:task); else assignments.push(item);
  saveData(); closeModal("taskModal"); refreshAll(); showToast(old?"Assignment updated":"Assignment added");
});
$("testForm").addEventListener("submit",e=>{
  e.preventDefault();
  const id=$("testId").value;
  const old=tests.find(item=>item.id===id);
  const item={id:id||makeId(),title:$("testTitle").value.trim(),subject:$("testSubject").value.trim(),testDate:$("testDate").value,testTime:$("testTime").value||"10:00",reminderDays:Number($("testReminder").value),notes:$("testNotes").value.trim(),createdAt:old?.createdAt||new Date().toISOString()};
  if(dateTime(item.testDate,item.testTime)<new Date()){showToast("Choose a future test date and time.");return;}
  if(old) tests=tests.map(test=>test.id===id?item:test); else tests.push(item);
  saveData(); closeModal("testModal"); refreshAll(); showToast(old?"Test updated":"Test added");
});

function createAssignmentReminderRecords() {
  const allItems=[
    ...assignments.filter(a=>!a.completed).map(a=>({id:a.id,kind:"assignment",title:a.title,subject:a.subject,date:a.dueDate,time:a.dueTime,days:a.reminderDays})),
    ...tests.map(t=>({id:t.id,kind:"test",title:t.title,subject:t.subject,date:t.testDate,time:t.testTime,days:t.reminderDays}))
  ];
  const now=new Date();
  allItems.forEach(item=>{
    const deadline=dateTime(item.date,item.time);
    const reminderAt=new Date(deadline.getTime()-item.days*86400000);
    const isRelevant=deadline>now && now>=reminderAt;
    const reminderId=`${item.kind}-${item.id}-${item.days}`;
    if(isRelevant && !reminders.some(r=>r.id===reminderId)){
      reminders.unshift({id:reminderId,kind:item.kind,title:item.title,subject:item.subject,date:item.date,time:item.time,createdAt:now.toISOString(),read:false,dismissed:false});
    }
  });
  // Keep the notification history manageable.
  reminders=reminders.slice(0,100);
}
function reminderMessage(reminder) {
  const days=daysUntil(reminder.date);
  if(days===0)return `${reminder.subject} · Due today at ${reminder.time||"11:59 PM"}.`;
  if(days===1)return `${reminder.subject} · Due tomorrow.`;
  return `${reminder.subject} · Due in ${days} days, on ${formatDate(reminder.date)}.`;
}
function renderReminders() {
  const list=$("reminderList");
  const visible=reminders.filter(r=>!r.dismissed && (activeReminderFilter==="all" || !r.read)).sort((a,b)=>new Date(a.date)-new Date(b.date));
  list.innerHTML=visible.map(r=>`
    <article class="full-reminder ${r.read?"":"unread"}">
      <div class="reminder-symbol">${r.kind==="test"?"▣":"☷"}</div>
      <div class="full-reminder-content"><strong>${escapeHTML(r.kind==="test"?"Test reminder":"Assignment reminder")}: ${escapeHTML(r.title)}</strong><p>${escapeHTML(reminderMessage(r))}</p><small>Added ${new Date(r.createdAt).toLocaleString("en-IN",{day:"numeric",month:"short",hour:"numeric",minute:"2-digit"})}</small></div>
      <div class="reminder-actions">${r.read? "":`<button class="small-action" data-read="${escapeHTML(r.id)}">Read</button>`}<button class="small-action delete" data-dismiss="${escapeHTML(r.id)}">Dismiss</button></div>
    </article>`).join("");
  $("reminderEmpty").classList.toggle("hidden",visible.length>0);
  list.querySelectorAll("[data-read]").forEach(btn=>btn.addEventListener("click",()=>{const r=reminders.find(x=>x.id===btn.dataset.read);if(r)r.read=true;saveData();refreshAll();}));
  list.querySelectorAll("[data-dismiss]").forEach(btn=>btn.addEventListener("click",()=>{const r=reminders.find(x=>x.id===btn.dataset.dismiss);if(r)r.dismissed=true;saveData();refreshAll();}));
}
document.querySelectorAll("[data-reminder-filter]").forEach(btn=>btn.addEventListener("click",()=>{activeReminderFilter=btn.dataset.reminderFilter;document.querySelectorAll(".reminder-tab").forEach(t=>t.classList.toggle("active",t===btn));renderReminders();}));
$("markAllRead").addEventListener("click",()=>{reminders.forEach(r=>{if(!r.dismissed)r.read=true;});saveData();refreshAll();showToast("All reminders marked as read");});

function renderDashboard() {
  const total=assignments.length, completed=assignments.filter(a=>a.completed).length, overdue=assignments.filter(isOverdue).length, pending=total-completed;
  $("statTotal").textContent=total;$("statCompleted").textContent=completed;$("statPending").textContent=pending;$("statOverdue").textContent=overdue;
  const percent=total?Math.round(completed/total*100):0;
  $("progressPercent").textContent=`${percent}%`;$("progressCount").textContent=`${completed} of ${total} tasks`;$("progressBar").style.width=`${percent}%`;
  $("progressCircle").style.background=`conic-gradient(var(--purple) ${percent*3.6}deg,#efedf6 0deg)`;
  const upcoming=assignments.filter(a=>!a.completed).sort((a,b)=>dateTime(a.dueDate,a.dueTime)-dateTime(b.dueDate,b.dueTime)).slice(0,4);
  $("dashboardTasks").innerHTML=upcoming.length?upcoming.map(a=>`<div class="compact-task"><button class="task-check" data-complete="${escapeHTML(a.id)}" aria-label="Mark ${escapeHTML(a.title)} complete"></button><div class="compact-task-info"><strong>${escapeHTML(a.title)}</strong><small>${escapeHTML(a.subject)} · ${escapeHTML(a.priority)} priority</small></div><span class="due-label ${isOverdue(a)?"urgent":""}">${escapeHTML(relativeDue(a.dueDate))}</span></div>`).join(""):`<div class="empty-inline">No assignments yet. Add your first task to get started.</div>`;
  $("dashboardTasks").querySelectorAll("[data-complete]").forEach(btn=>btn.addEventListener("click",()=>completeAssignment(btn.dataset.complete)));
  const upcomingReminders=[
    ...assignments.filter(a=>!a.completed).map(a=>({title:a.title,subject:a.subject,date:a.dueDate,kind:"Assignment"})),
    ...tests.map(t=>({title:t.title,subject:t.subject,date:t.testDate,kind:"Test"}))
  ].filter(x=>daysUntil(x.date)>=0).sort((a,b)=>a.date.localeCompare(b.date)).slice(0,3);
  $("dashboardReminders").innerHTML=upcomingReminders.length?upcomingReminders.map(r=>`<div class="reminder-chip"><strong>${escapeHTML(r.title)}</strong><small>${escapeHTML(r.kind)} · ${escapeHTML(r.subject)}</small><small class="chip-date">${escapeHTML(relativeDue(r.date))}</small></div>`).join(""):`<div class="empty-inline">Nothing coming up. You're all clear.</div>`;
}
function completeAssignment(id) {
  assignments=assignments.map(a=>a.id===id?{...a,completed:!a.completed}:a);
  saveData();refreshAll();showToast(assignments.find(a=>a.id===id)?.completed?"Marked as completed":"Moved back to pending");
}
function renderAssignments() {
  const search=$("assignmentSearch").value.toLowerCase().trim(), filter=$("assignmentFilter").value, subject=$("subjectFilter").value;
  const subjects=[...new Set(assignments.map(a=>a.subject))].sort();
  $("subjectFilter").innerHTML='<option value="all">All subjects</option>'+subjects.map(s=>`<option value="${escapeHTML(s)}">${escapeHTML(s)}</option>`).join("");
  $("subjectFilter").value=subjects.includes(subject)?subject:"all";
  const filtered=assignments.filter(a=>{
    const matchesSearch=`${a.title} ${a.subject} ${a.description}`.toLowerCase().includes(search);
    const matchesFilter=filter==="all"||(filter==="pending"&&!a.completed&&!isOverdue(a))||(filter==="completed"&&a.completed)||(filter==="overdue"&&isOverdue(a));
    return matchesSearch&&matchesFilter&&($("subjectFilter").value==="all"||a.subject===$("subjectFilter").value);
  }).sort((a,b)=>dateTime(a.dueDate,a.dueTime)-dateTime(b.dueDate,b.dueTime));
  $("assignmentList").innerHTML=filtered.map(a=>`
    <article class="assignment-card">
      <div class="card-top"><span class="subject-tag">${escapeHTML(a.subject)}</span><span class="priority ${escapeHTML(a.priority)}">${escapeHTML(a.priority)} priority</span></div>
      <h3>${escapeHTML(a.title)}</h3><p class="card-description">${escapeHTML(a.description||"No additional description.")}</p>
      <div class="card-meta"><span>◷ ${escapeHTML(formatDate(a.dueDate))}, ${escapeHTML(a.dueTime)}</span><span class="status-pill ${a.completed?"completed":isOverdue(a)?"overdue":""}">${a.completed?"Completed":isOverdue(a)?"Overdue":"Pending"}</span></div>
      <div class="card-actions"><button class="small-action complete" data-complete="${escapeHTML(a.id)}">${a.completed?"↶ Reopen":"✓ Complete"}</button><button class="small-action" data-edit="${escapeHTML(a.id)}">Edit</button><button class="small-action delete" data-delete="${escapeHTML(a.id)}">Delete</button></div>
    </article>`).join("");
  $("assignmentEmpty").classList.toggle("hidden",filtered.length>0);
  $("assignmentList").querySelectorAll("[data-complete]").forEach(b=>b.addEventListener("click",()=>completeAssignment(b.dataset.complete)));
  $("assignmentList").querySelectorAll("[data-edit]").forEach(b=>b.addEventListener("click",()=>openModal("assignment",assignments.find(a=>a.id===b.dataset.edit))));
  $("assignmentList").querySelectorAll("[data-delete]").forEach(b=>b.addEventListener("click",()=>{if(confirm("Delete this assignment?")){assignments=assignments.filter(a=>a.id!==b.dataset.delete);saveData();refreshAll();showToast("Assignment deleted");}}));
}
function renderTests() {
  const search=$("testSearch").value.toLowerCase().trim(),filter=$("testFilter").value;
  const filtered=tests.filter(t=>`${t.title} ${t.subject} ${t.notes}`.toLowerCase().includes(search)&& (filter==="all"||(filter==="upcoming"&&dateTime(t.testDate,t.testTime)>=new Date())||(filter==="past"&&dateTime(t.testDate,t.testTime)<new Date()))).sort((a,b)=>dateTime(a.testDate,a.testTime)-dateTime(b.testDate,b.testTime));
  $("testList").innerHTML=filtered.map(t=>{const d=new Date(`${t.testDate}T12:00:00`);return `<article class="test-card"><div class="date-tile"><strong>${d.getDate()}</strong><small>${d.toLocaleDateString("en-IN",{month:"short"})}</small></div><div class="test-info"><h3>${escapeHTML(t.title)}</h3><p>${escapeHTML(t.subject)} · ${escapeHTML(formatDateTime(t.testDate,t.testTime))}</p>${t.notes?`<div class="test-notes">${escapeHTML(t.notes)}</div>`:""}</div><div class="test-actions"><button class="small-action" data-edit-test="${escapeHTML(t.id)}">Edit</button><button class="small-action delete" data-delete-test="${escapeHTML(t.id)}">Delete</button></div></article>`;}).join("");
  $("testEmpty").classList.toggle("hidden",filtered.length>0);
  $("testList").querySelectorAll("[data-edit-test]").forEach(b=>b.addEventListener("click",()=>openModal("test",tests.find(t=>t.id===b.dataset.editTest))));
  $("testList").querySelectorAll("[data-delete-test]").forEach(b=>b.addEventListener("click",()=>{if(confirm("Delete this test?")){tests=tests.filter(t=>t.id!==b.dataset.deleteTest);saveData();refreshAll();showToast("Test deleted");}}));
}
function renderProgress() {
  const total=assignments.length,completed=assignments.filter(a=>a.completed).length,overdue=assignments.filter(isOverdue).length,pending=total-completed,percent=total?Math.round(completed/total*100):0;
  $("bigProgress").textContent=`${percent}%`;$("bigProgressBar").style.width=`${percent}%`;
  $("breakCompleted").textContent=completed;$("breakPending").textContent=pending-overdue;$("breakOverdue").textContent=overdue;$("breakTotal").textContent=total;
}
function refreshAll() {
  createAssignmentReminderRecords();saveData();renderDashboard();renderAssignments();renderTests();renderReminders();renderProgress();
  $("navAssignmentCount").textContent=assignments.filter(a=>!a.completed).length;
  const unread=reminders.filter(r=>!r.read&&!r.dismissed).length;
  $("unreadBadge").textContent=unread;$("unreadBadge").classList.toggle("hidden",unread===0);
  $("navReminderDot").classList.toggle("show",unread>0);
}
["assignmentSearch","assignmentFilter","subjectFilter"].forEach(id=>$(id).addEventListener(id==="assignmentSearch"?"input":"change",renderAssignments));
["testSearch","testFilter"].forEach(id=>$(id).addEventListener(id==="testSearch"?"input":"change",renderTests));

function initialise() {
  const now=new Date(),hour=now.getHours();
  $("greeting").innerHTML=`${hour<12?"Good morning":hour<17?"Good afternoon":"Good evening"}, student <span>✦</span>`;
  $("todayLabel").textContent=now.toLocaleDateString("en-IN",{weekday:"short",day:"numeric",month:"short",year:"numeric"});
  $("year").textContent=now.getFullYear();
  $("taskDate").min=todayISO();$("testDate").min=todayISO();
  refreshAll();
  // Recheck while this page remains open; this is an in-app reminder, not a background push notification.
  setInterval(()=>{refreshAll();},60000);
}
initialise();
