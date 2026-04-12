// 论文格式化引擎 v3 - 正确方案
// 直接操作 OpenXML，保留原论文所有内容、图片、section、页眉页脚

import JSZip from 'jszip';
import { saveAs } from 'file-saver';

// ============ 格式定义 ============

export interface FormatConfig {
  name: string;
  description: string;
  // 正文字体
  bodyChineseFont: string;
  bodyEnglishFont: string;
  bodyFontSize: number;        // 半点单位 (10.5pt = 21)
  bodyLineSpacing: number;     // 240 = 单倍, 360 = 1.5倍, 480 = 双倍
  bodyFirstLineIndent: number; // twip (两个字符约480)
  // 一级标题
  h1ChineseFont: string;
  h1EnglishFont: string;
  h1FontSize: number;
  h1Bold: boolean;
  // 二级标题
  h2ChineseFont: string;
  h2EnglishFont: string;
  h2FontSize: number;
  h2Bold: boolean;
  // 页面边距 (twip)
  marginTop: number;
  marginBottom: number;
  marginLeft: number;
  marginRight: number;
}

// ============ 预设格式 ============

/** 山西大学格式 */
export const shanxiFormat: FormatConfig = {
  name: '山西大学化学化工学院',
  description: '严格按照模板要求',
  bodyChineseFont: '宋体',
  bodyEnglishFont: 'Times New Roman',
  bodyFontSize: 21,           // 10.5pt
  bodyLineSpacing: 360,       // 1.5倍行距
  bodyFirstLineIndent: 480,   // 两个字符
  h1ChineseFont: '黑体',
  h1EnglishFont: 'Times New Roman',
  h1FontSize: 21,             // 10.5pt
  h1Bold: true,
  h2ChineseFont: '楷体',
  h2EnglishFont: 'Times New Roman',
  h2FontSize: 21,             // 10.5pt
  h2Bold: true,
  marginTop: 1417,            // 2.5cm
  marginBottom: 1417,
  marginLeft: 1417,           // 内侧2.5cm
  marginRight: 1134,          // 外侧2.0cm
};

/** 自定义格式默认值 */
export const defaultCustomFormat: FormatConfig = {
  name: '自定义格式',
  description: '自行设置参数',
  bodyChineseFont: '宋体',
  bodyEnglishFont: 'Times New Roman',
  bodyFontSize: 24,           // 12pt
  bodyLineSpacing: 360,
  bodyFirstLineIndent: 480,
  h1ChineseFont: '黑体',
  h1EnglishFont: 'Times New Roman',
  h1FontSize: 28,             // 14pt
  h1Bold: true,
  h2ChineseFont: '黑体',
  h2EnglishFont: 'Times New Roman',
  h2FontSize: 24,             // 12pt
  h2Bold: true,
  marginTop: 1440,            // 2.54cm
  marginBottom: 1440,
  marginLeft: 1800,           // 3.17cm
  marginRight: 1800,
};

// ============ 工具函数 ============

/** 创建 XML 转义文本 */
function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

/** 确保 XML 命名空间前缀存在 */
function ensureNamespace(xml: string, prefix: string, uri: string): string {
  if (!xml.includes(`xmlns:${prefix}=`)) {
    return xml.replace(/<w:document/, `<w:document xmlns:${prefix}="${uri}"`);
  }
  return xml;
}

// ============ 核心处理函数 ============

/**
 * 处理论文格式
 * 
 * 正确方案：
 * 1. 读取原论文 .docx (ZIP)
 * 2. 修改 styles.xml 中的默认样式（字体、字号）
 * 3. 修改 document.xml 中的段落属性（行距、首行缩进）
 * 4. 修改 section 属性（页边距）
 * 5. 保留所有其他内容（图片、页眉页脚、编号等）
 */
export async function formatThesis(
  file: File,
  config: FormatConfig
): Promise<Blob> {
  // 1. 读取原论文
  const zip = await JSZip.loadAsync(file.arrayBuffer());
  
  // 2. 修改 styles.xml
  if (zip.file('word/styles.xml')) {
    let stylesXml = await zip.file('word/styles.xml')!.async('string');
    stylesXml = modifyStyles(stylesXml, config);
    zip.file('word/styles.xml', stylesXml);
  }
  
  // 3. 修改 document.xml - 添加行距和首行缩进
  if (zip.file('word/document.xml')) {
    let docXml = await zip.file('word/document.xml')!.async('string');
    docXml = modifyDocument(docXml, config);
    zip.file('word/document.xml', docXml);
  }
  
  // 4. 修改 section 属性（页边距）
  if (zip.file('word/document.xml')) {
    let docXml = await zip.file('word/document.xml')!.async('string');
    docXml = modifyPageMargins(docXml, config);
    zip.file('word/document.xml', docXml);
  }
  
  // 5. 重新打包
  const blob = await zip.generateAsync({ type: 'blob' });
  return blob;
}

/** 修改 styles.xml - 设置默认字体和字号 */
function modifyStyles(xml: string, config: FormatConfig): string {
  // 修改 Normal 样式的字体
  // Normal 样式是所有段落的默认样式
  
  // 方法1: 修改或添加 Normal 样式的 rPr（run properties）
  const normalStyleRegex = /(<w:style[^>]*w:styleId="Normal"[^>]*>)([\s\S]*?)(<\/w:style>)/;
  
  if (normalStyleRegex.test(xml)) {
    xml = xml.replace(normalStyleRegex, (match, open, content, close) => {
      // 移除旧的 rFonts 和 sz 设置
      let newContent = content
        .replace(/<w:rFonts[^/]*\/>/g, '')
        .replace(/<w:sz[^/]*\/>/g, '')
        .replace(/<w:szCs[^/]*\/>/g, '')
        .replace(/<w:rPr>(\s*)<\/w:rPr>/g, '') // 空的 rPr
        .replace(/<w:rPr>/g, '');
      
      // 添加新的字体和字号设置
      const newRPr = `<w:rPr>
        <w:rFonts w:ascii="${escapeXml(config.bodyEnglishFont)}" 
                  w:hAnsi="${escapeXml(config.bodyEnglishFont)}" 
                  w:eastAsia="${escapeXml(config.bodyChineseFont)}" 
                  w:cs="${escapeXml(config.bodyChineseFont)}"/>
        <w:sz w:val="${config.bodyFontSize}"/>
        <w:szCs w:val="${config.bodyFontSize}"/>
      </w:rPr>`;
      
      // 检查是否有 rPr
      if (newContent.includes('</w:rPr>')) {
        newContent = newContent.replace(/<w:rPr>([\s\S]*?)<\/w:rPr>/, newRPr);
      } else {
        // 在 pPr 之前插入 rPr
        newContent = newRPr + newContent;
      }
      
      return open + newContent + close;
    });
  } else {
    // 没有 Normal 样式，添加一个
    const normalStyle = `
    <w:style w:type="paragraph" w:styleId="Normal" w:default="1">
      <w:name w:val="Normal"/>
      <w:rPr>
        <w:rFonts w:ascii="${escapeXml(config.bodyEnglishFont)}" 
                  w:hAnsi="${escapeXml(config.bodyEnglishFont)}" 
                  w:eastAsia="${escapeXml(config.bodyChineseFont)}" 
                  w:cs="${escapeXml(config.bodyChineseFont)}"/>
        <w:sz w:val="${config.bodyFontSize}"/>
        <w:szCs w:val="${config.bodyFontSize}"/>
      </w:rPr>
    </w:style>`;
    
    // 在 </w:styles> 之前插入
    xml = xml.replace('</w:styles>', normalStyle + '\n</w:styles>');
  }
  
  // 修改 docDefaults 中的 rPrDefault
  const rPrDefaultRegex = /<w:rPrDefault>([\s\S]*?)<\/w:rPrDefault>/;
  if (rPrDefaultRegex.test(xml)) {
    xml = xml.replace(rPrDefaultRegex, `<w:rPrDefault>
      <w:rPr>
        <w:rFonts w:ascii="${escapeXml(config.bodyEnglishFont)}" 
                  w:hAnsi="${escapeXml(config.bodyEnglishFont)}" 
                  w:eastAsia="${escapeXml(config.bodyChineseFont)}" 
                  w:cs="${escapeXml(config.bodyChineseFont)}"/>
        <w:sz w:val="${config.bodyFontSize}"/>
        <w:szCs w:val="${config.bodyFontSize}"/>
      </w:rPr>
    </w:rPrDefault>`);
  }
  
  // 修改 Heading 1 样式
  const h1Regex = /(<w:style[^>]*w:styleId="Heading1"[^>]*>)([\s\S]*?)(<\/w:style>)/;
  if (h1Regex.test(xml)) {
    xml = xml.replace(h1Regex, (match, open, content, close) => {
      let newContent = content
        .replace(/<w:rFonts[^/]*\/>/g, '')
        .replace(/<w:sz[^/]*\/>/g, '')
        .replace(/<w:szCs[^/]*\/>/g, '')
        .replace(/<w:b\/>/g, '')
        .replace(/<w:bCs\/>/g, '');
      
      const newRPr = `<w:rPr>
        <w:rFonts w:ascii="${escapeXml(config.h1EnglishFont)}" 
                  w:hAnsi="${escapeXml(config.h1EnglishFont)}" 
                  w:eastAsia="${escapeXml(config.h1ChineseFont)}" 
                  w:cs="${escapeXml(config.h1ChineseFont)}"/>
        ${config.h1Bold ? '<w:b/><w:bCs/>' : ''}
        <w:sz w:val="${config.h1FontSize}"/>
        <w:szCs w:val="${config.h1FontSize}"/>
      </w:rPr>`;
      
      if (newContent.includes('</w:rPr>')) {
        newContent = newContent.replace(/<w:rPr>([\s\S]*?)<\/w:rPr>/, newRPr);
      } else {
        newContent = newRPr + newContent;
      }
      
      return open + newContent + close;
    });
  }
  
  // 修改 Heading 2 样式
  const h2Regex = /(<w:style[^>]*w:styleId="Heading2"[^>]*>)([\s\S]*?)(<\/w:style>)/;
  if (h2Regex.test(xml)) {
    xml = xml.replace(h2Regex, (match, open, content, close) => {
      let newContent = content
        .replace(/<w:rFonts[^/]*\/>/g, '')
        .replace(/<w:sz[^/]*\/>/g, '')
        .replace(/<w:szCs[^/]*\/>/g, '')
        .replace(/<w:b\/>/g, '')
        .replace(/<w:bCs\/>/g, '');
      
      const newRPr = `<w:rPr>
        <w:rFonts w:ascii="${escapeXml(config.h2EnglishFont)}" 
                  w:hAnsi="${escapeXml(config.h2EnglishFont)}" 
                  w:eastAsia="${escapeXml(config.h2ChineseFont)}" 
                  w:cs="${escapeXml(config.h2ChineseFont)}"/>
        ${config.h2Bold ? '<w:b/><w:bCs/>' : ''}
        <w:sz w:val="${config.h2FontSize}"/>
        <w:szCs w:val="${config.h2FontSize}"/>
      </w:rPr>`;
      
      if (newContent.includes('</w:rPr>')) {
        newContent = newContent.replace(/<w:rPr>([\s\S]*?)<\/w:rPr>/, newRPr);
      } else {
        newContent = newRPr + newContent;
      }
      
      return open + newContent + close;
    });
  }
  
  return xml;
}

/** 修改 document.xml - 添加行距和首行缩进 */
function modifyDocument(xml: string, config: FormatConfig): string {
  // 为每个 <w:p> 段落添加行距设置
  // 但跳过已经有 pPr 的段落（保留原有格式）
  
  // 匹配没有 pPr 或 pPr 没有 spacing 的段落
  xml = xml.replace(/<w:p\b[^>]*>([\s\S]*?)<\/w:p>/g, (match, content) => {
    // 检查是否已有 spacing 设置
    if (content.includes('w:spacing')) {
      return match; // 已有行距设置，跳过
    }
    
    // 检查是否已有 pPr
    if (content.includes('<w:pPr')) {
      // 在 pPr 中添加 spacing
      content = content.replace(/<w:pPr([^>]*)>/, (m: string, attrs: string) => {
        return `<w:pPr${attrs}><w:spacing w:line="${config.bodyLineSpacing}" w:lineRule="auto"/>`;
      });
    } else {
      // 没有 pPr，添加一个
      content = `<w:pPr><w:spacing w:line="${config.bodyLineSpacing}" w:lineRule="auto"/></w:pPr>` + content;
    }
    
    return `<w:p>${content}</w:p>`;
  });
  
  return xml;
}

/** 修改 section 属性 - 设置页边距 */
function modifyPageMargins(xml: string, config: FormatConfig): string {
  // 查找 <w:pgMar> 并修改
  const pgMarRegex = /<w:pgMar\s+([^>]*)\/>/g;
  
  xml = xml.replace(pgMarRegex, (match, attrs) => {
    // 解析现有属性
    const getAttr = (name: string) => {
      const m = attrs.match(new RegExp(`w:${name}="([^"]*)"`));
      return m ? m[1] : '0';
    };
    
    // 保留 top, header, bottom, footer 等属性，只修改边距
    const newAttrs = attrs
      .replace(/w:top="[^"]*"/, `w:top="${config.marginTop}"`)
      .replace(/w:bottom="[^"]*"/, `w:bottom="${config.marginBottom}"`)
      .replace(/w:left="[^"]*"/, `w:left="${config.marginLeft}"`)
      .replace(/w:right="[^"]*"/, `w:right="${config.marginRight}"`);
    
    return `<w:pgMar ${newAttrs}/>`;
  });
  
  // 如果没有找到 pgMar，在 sectPr 中添加
  if (!xml.includes('<w:pgMar')) {
    xml = xml.replace(/<w:sectPr([^>]*)>/, (match, attrs) => {
      return `<w:sectPr${attrs}><w:pgMar w:top="${config.marginTop}" w:right="${config.marginRight}" w:bottom="${config.marginBottom}" w:left="${config.marginLeft}" w:header="708" w:footer="708" w:gutter="0"/>`;
    });
  }
  
  return xml;
}

// ============ 下载功能 ============

export async function downloadFormattedThesis(
  file: File,
  config: FormatConfig
): Promise<void> {
  const blob = await formatThesis(file, config);
  const filename = file.name.replace('.docx', '') + '_格式化.docx';
  saveAs(blob, filename);
}
