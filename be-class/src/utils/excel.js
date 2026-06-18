const ExcelJS = require('exceljs');

 
function createWorkbook() {
    return new ExcelJS.Workbook();
}

 
function createWorksheet(workbook, sheetName = 'Sheet1') {
    return workbook.addWorksheet(sheetName);
}

 
function setHeaders(worksheet, headers, headerStyle = null) {
    worksheet.columns = headers.map(header => ({
        header: header.title,
        key: header.key,
        width: header.width || 15
    }));

    if (headerStyle) {
        const headerRow = worksheet.getRow(1);
        headerRow.eachCell((cell) => {
            Object.assign(cell, headerStyle);
        });
        headerRow.commit();
    }

    return worksheet;
}

 
function addDataToWorksheet(worksheet, data) {
    data.forEach(row => {
        worksheet.addRow(row);
    });
    return worksheet;
}

 
function applyCellStyle(worksheet, range, style) {
    worksheet.eachRow((row, rowNumber) => {
        row.eachCell((cell) => {
            Object.assign(cell, style);
        });
    });
    return worksheet;
}

 
function autoFitColumns(worksheet) {
    worksheet.columns.forEach(column => {
        let maxLength = 0;
        column.eachCell({ includeEmpty: false }, (cell) => {
            const columnLength = cell.value ? cell.value.toString().length : 10;
            if (columnLength > maxLength) {
                maxLength = columnLength;
            }
        });
        column.width = Math.min(Math.max(maxLength + 2, 10), 50);
    });
    return worksheet;
}

 
function addTableBorders(worksheet, startRow, endRow, startCol, endCol) {
    for (let i = startRow; i <= endRow; i++) {
        for (let j = startCol; j <= endCol; j++) {
            const cell = worksheet.getCell(i, j);
            cell.border = {
                top: { style: 'thin' },
                left: { style: 'thin' },
                bottom: { style: 'thin' },
                right: { style: 'thin' }
            };
        }
    }
    return worksheet;
}

function createMultiSheetExcel(sheetsData) {
    const workbook = createWorkbook();
    
    sheetsData.forEach(sheetData => {
        const { name, headers, data, headerStyle, dataStyle } = sheetData;
        
        const worksheet = createWorksheet(workbook, name);
        setHeaders(worksheet, headers, headerStyle);
        addDataToWorksheet(worksheet, data);
        
        if (dataStyle) {
            applyCellStyle(worksheet, null, dataStyle);
        }
        
        autoFitColumns(worksheet);
        addTableBorders(worksheet, 1, data.length + 1, 1, headers.length);
    });
    
    return workbook;
}

 
const DEFAULT_HEADER_STYLE = {
    font: { bold: true, color: { argb: 'FFFFFF' } },
    fill: { type: 'pattern', pattern: 'solid', fgColor: { argb: '366092' } },
    alignment: { horizontal: 'center', vertical: 'middle' }
};
 
const DEFAULT_DATA_STYLE = {
    alignment: { horizontal: 'left', vertical: 'middle' },
    font: { size: 11 }
};

module.exports = {
    createWorkbook,
    createWorksheet,
    setHeaders,
    addDataToWorksheet,
    applyCellStyle,
    autoFitColumns,
    addTableBorders,
    createMultiSheetExcel,
    DEFAULT_HEADER_STYLE,
    DEFAULT_DATA_STYLE
};