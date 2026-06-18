const ExcelJS = require('exceljs');
const path = require('path');
const fs = require('fs').promises;

// Tạo file Excel mẫu để frontend tham khảo
async function createSampleExcelFile() {
  try {
    const workbook = new ExcelJS.Workbook();
    const worksheet = workbook.addWorksheet('Điểm số');

    // Tạo header
    worksheet.columns = [
      { header: 'MSSV', key: 'mssv', width: 15 },
      { header: 'Họ và tên', key: 'name', width: 25 },
      { header: 'Email', key: 'email', width: 30 },
      { header: 'Chuyên cần', key: 'attendance', width: 12 },
      { header: 'Bài tập', key: 'homework', width: 12 },
      { header: 'Giữa kỳ', key: 'midterm', width: 12 },
      { header: 'Cuối kỳ', key: 'final', width: 12 },
      { header: 'Điểm chữ', key: 'letterGrade', width: 12 },
      { header: 'GPA', key: 'gpaValue', width: 12 }
    ];

    // Style cho header
    worksheet.getRow(1).font = { bold: true };
    worksheet.getRow(1).fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'FFE0E0E0' }
    };

    // Thêm dữ liệu mẫu
    const sampleData = [
      {
        mssv: 'SV001',
        name: 'Nguyễn Văn A',
        email: 'nguyenvana@example.com',
        attendance: 9,
        homework: 8,
        midterm: 7.5,
        final: 8.5,
        letterGrade: 'B+',
        gpaValue: 3.3
      },
      {
        mssv: 'SV002',
        name: 'Trần Thị B',
        email: 'tranthib@example.com',
        attendance: 10,
        homework: 9,
        midterm: 8.5,
        final: 9,
        letterGrade: 'A',
        gpaValue: 3.7
      },
      {
        mssv: 'SV003',
        name: 'Lê Văn C',
        email: 'levanc@example.com',
        attendance: 7,
        homework: 6,
        midterm: 5.5,
        final: 6.5,
        letterGrade: 'C+',
        gpaValue: 2.3
      },
      {
        mssv: 'SV004',
        name: 'Phạm Thị D',
        email: 'phamthid@example.com',
        attendance: 8,
        homework: 7,
        midterm: 6.5,
        final: 7,
        letterGrade: 'B',
        gpaValue: 3.0
      },
      {
        mssv: 'SV005',
        name: 'Hoàng Văn E',
        email: 'hoangvane@example.com',
        attendance: 6,
        homework: 5,
        midterm: 4.5,
        final: 5,
        letterGrade: 'D+',
        gpaValue: 1.3
      }
    ];

    // Thêm dữ liệu mẫu vào worksheet
    sampleData.forEach(data => {
      worksheet.addRow(data);
    });

    // Thêm hướng dẫn
    worksheet.addRow({});
    worksheet.addRow({ mssv: 'HƯỚNG DẪN SỬ DỤNG:' });
    worksheet.addRow({ mssv: '1. Điểm số từ 0-10 (Chuyên cần, Bài tập, Giữa kỳ, Cuối kỳ)' });
    worksheet.addRow({ mssv: '2. Điểm chữ: A, B+, B, C+, C, D+, D, F' });
    worksheet.addRow({ mssv: '3. GPA: 0.0-4.0' });
    worksheet.addRow({ mssv: '4. Không xóa các cột header' });
    worksheet.addRow({ mssv: '5. Lưu file dưới định dạng .xlsx' });
    worksheet.addRow({ mssv: '6. Có thể xóa các dòng mẫu và thêm dữ liệu thực' });
    worksheet.addRow({ mssv: '7. MSSV, Họ tên, Email phải khớp với dữ liệu trong hệ thống' });

    // Style cho hướng dẫn
    for (let i = sampleData.length + 2; i <= sampleData.length + 9; i++) {
      worksheet.getRow(i).font = { italic: true, color: { argb: 'FF666666' } };
    }

    // Tạo thư mục temp nếu chưa có
    const tempDir = path.join(__dirname, '../../temp');
    await fs.mkdir(tempDir, { recursive: true });

    // Lưu file
    const fileName = 'mau_diem_excel.xlsx';
    const filePath = path.join(tempDir, fileName);
    await workbook.xlsx.writeFile(filePath);

    console.log(`File mẫu đã được tạo: ${filePath}`);
    return filePath;

  } catch (error) {
    console.error('Lỗi tạo file mẫu:', error);
    throw error;
  }
}

// Chạy script để tạo file mẫu
if (require.main === module) {
  createSampleExcelFile()
    .then(filePath => {
      console.log('✅ Tạo file mẫu Excel thành công!');
      console.log(`📁 Đường dẫn: ${filePath}`);
    })
    .catch(error => {
      console.error('❌ Lỗi tạo file mẫu:', error);
    });
}

module.exports = { createSampleExcelFile };

