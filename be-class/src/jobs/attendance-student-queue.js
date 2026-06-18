const createQueue = require('../config/bull');
const attendanceJob = require('./attendance-student');

const queueName = 'loop-attendance-student';
const loopAttendanceStudent = createQueue(queueName);

loopAttendanceStudent.process(attendanceJob);

function attendanceStudentJob() {
  return loopAttendanceStudent.add(
    { note: 'run-every-2-minutes' },
    {
      repeat: { every: 2 * 60 * 1000 },
      jobId: 'two-minute-cron',
      removeOnComplete: true,
      removeOnFail: 10,
    }
  );
}

loopAttendanceStudent.on('completed', (job) => {
  console.log(`✅ Completed job ${job.id}`);
});
loopAttendanceStudent.on('failed', (job, err) => {
  console.error(`❌ Failed job ${job?.id}:`, err?.message);
});

module.exports = { loopAttendanceStudent, attendanceStudentJob };
