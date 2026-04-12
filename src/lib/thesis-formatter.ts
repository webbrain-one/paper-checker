// 智能论文格式化引擎 v2
// 解决问题：1. 结构识别差 2. 封面图片丢失

import {
  Document,
  Packer,
  Paragraph,
  TextRun,
  AlignmentType,
  ImageRun,
  PageBreak,
  ExternalHyperlink,
  convertInchesToTwip,
} from 'docx';
import { saveAs } from 'file-saver';

// ============ 格式定义 ============

export interface ThesisFormat {
  name: string;
  description: string;
  page: {
    width: number;
    height: number;
    marginTop: number;
    marginBottom: number;
    marginLeft: number;
    marginRight: number;
  };
  body: {
    fontFamily: string;
    fontSize: number;
    lineSpacing: number;
    firstLineIndent: number;
  };
  headings: {
    h1: { fontFamily: string; fontSize: number; bold: boolean; spacingBefore: number; spacingAfter: number; };
    h2: { fontFamily: string; fontSize: number; bold: boolean; spacingBefore: number; spacingAfter: number; };
    h3: { fontFamily: string; fontSize: number; bold: boolean; };
  };
  english: {
    fontFamily: string;
    fontSize: number;
  };
}

// ============ 山西大学格式 ============

export const shanxiFormat: ThesisFormat = {
  name: '山西大学化学化工学院毕业论文格式',
  description: '严格按照模板要求',
  page: {
    width: 21, height: 29.7,
    marginTop: 2.5, marginBottom: 2.5,
    marginLeft: 2.5, marginRight: 2.0,
  },
  body: {
    fontFamily: '宋体', fontSize: 10.5, lineSpacing: 1.5, firstLineIndent: 2,
  },
  headings: {
    h1: { fontFamily: '黑体', fontSize: 10.5, bold: true, spacingBefore: 240, spacingAfter: 0 },
    h2: { fontFamily: '楷体', fontSize: 10.5, bold: true, spacingBefore: 0, spacingAfter: 0 },
    h3: { fontFamily: '楷体', fontSize: 10.5, bold: true },
  },
  english: {
    fontFamily: 'Times New Roman', fontSize: 10.5,
  },
};

// ============ 自定义格式默认值 ============

export const defaultCustomFormat: ThesisFormat = {
  name: '自定义格式',
  description: '自行设置各项参数',
  page: {
    width: 21, height: 29.7,
    marginTop: 2.54, marginBottom: 2.54,
    marginLeft: 3.17, marginRight: 3.17,
  },
  body: {
    fontFamily: '宋体', fontSize: 12, lineSpacing: 1.5, firstLineIndent: 2,
  },
  headings: {
    h1: { fontFamily: '黑体', fontSize: 14, bold: true, spacingBefore: 240, spacingAfter: 0 },
    h2: { fontFamily: '黑体', fontSize: 12, bold: true, spacingBefore: 0, spacingAfter: 0 },
    h3: { fontFamily: '黑体', fontSize: 12, bold: true },
  },
  english: {
    fontFamily: 'Times New Roman', fontSize: 12,
  },
};

// ============ HTML 解析（核心改进）============

interface ParsedElement {
  type: 'cover' | 'heading1' | 'heading2' | 'heading3' | 'body' | 'image' | 'table' | 'break';
  content: string;
  bold?: boolean;
  italic?: boolean;
  alignment?: 'left' | 'center' | 'right';
  isEnglish?: boolean;
  imageUrl?: string;
  imageBase64?: string;
  style?: Record<string, string>;
}

/** 解析 mammoth HTML 输出，智能识别结构 */
export function parseHTMLStructure(html: string): ParsedElement[] {
  const elements: ParsedElement[] = [];
  
  // 创建临时 DOM 解析器
  const parser = typeof DOMParser !== 'undefined' 
    ? new DOMParser() 
    : null;
  
  if (!parser) {
    // 服务端渲染时无法用 DOMParser，用正则解析
    return parseHTMLWithRegex(html);
  }
  
  const doc = parser.parseFromString(html, 'text/html');
  
  // 检测是否在封面区域
  let isCoverPage = true;
  let elementCount = 0;
  
  function walkNode(node: Node, depth: number = 0) {
    if (node.nodeType === Node.ELEMENT_NODE) {
      const el = node as HTMLElement;
      const tagName = el.tagName.toLowerCase();
      
      // 处理图片
      if (tagName === 'img') {
        const src = el.getAttribute('src') || '';
        elements.push({
          type: 'image',
          content: '',
          imageUrl: src,
          imageBase64: src.startsWith('data:') ? src : undefined,
        });
        return;
      }
      
      // 处理表格
      if (tagName === 'table') {
        elements.push({
          type: 'table',
          content: el.textContent || '',
        });
        return;
      }
      
      // 处理换页（mammoth 用 hr 或特定 class 表示）
      if (tagName === 'hr' || el.classList.contains('page-break')) {
        elements.push({ type: 'break', content: '' });
        isCoverPage = false; // 换页后不再是封面
        return;
      }
      
      // 递归处理子节点
      for (const child of Array.from(el.childNodes)) {
        walkNode(child, depth + 1);
      }
      
    } else if (node.nodeType === Node.TEXT_NODE) {
      const text = node.textContent?.trim();
      if (!text) return;
      
      const parent = node.parentElement;
      if (!parent) return;
      
      const style = parent.getAttribute('style') || '';
      const isBold = style.includes('font-weight:bold') || style.includes('font-weight: 700') || 
                     parent.tagName === 'STRONG' || parent.tagName === 'B';
      const isItalic = style.includes('font-style:italic') || parent.tagName === 'EM' || parent.tagName === 'I';
      const textAlign = style.match(/text-align:\s*(\w+)/)?.[1] || 'left';
      const isCenter = textAlign === 'center';
      
      elementCount++;
      
      // 判断是否在封面区域（前20个元素通常是封面）
      if (elementCount < 20 && isCoverPage) {
        elements.push({
          type: 'cover',
          content: text,
          bold: isBold,
          alignment: isCenter ? 'center' : 'left',
        });
        return;
      }
      
      // 判断标题级别
      if (isBold && text.length < 30) {
        // 一级标题：加粗、短文本
        if (text.match(/^[0-9]+[\.\s]/) || text.match(/^[一二三四五六七八九十]+[\.\s、]/) ||
            text.match(/^(摘\s*要|Abstract|参考文献|致谢|结论|引言|前言|实验部分|结果与讨论)/)) {
          elements.push({
            type: 'heading1',
            content: text,
            bold: true,
            alignment: isCenter ? 'center' : 'left',
          });
          return;
        }
        
        // 二级标题
        if (text.match(/^[0-9]+\.[0-9]+/)) {
          elements.push({
            type: 'heading2',
            content: text,
            bold: true,
          });
          return;
        }
      }
      
      // 判断是否英文内容
      const englishRatio = (text.match(/[a-zA-Z]/g) || []).length / text.length;
      const isEnglish = englishRatio > 0.5;
      
      // 正文
      elements.push({
        type: 'body',
        content: text,
        bold: isBold,
        italic: isItalic,
        alignment: isCenter ? 'center' : 'left',
        isEnglish,
      });
    }
  }
  
  walkNode(doc.body);
  
  return elements;
}

/** 服务端正则解析 HTML（备用方案）*/
function parseHTMLWithRegex(html: string): ParsedElement[] {
  const elements: ParsedElement[] = [];
  
  // 提取图片
  const imgRegex = /<img[^>]+src="([^"]+)"[^>]*>/g;
  let match;
  while ((match = imgRegex.exec(html)) !== null) {
    elements.push({
      type: 'image',
      content: '',
      imageUrl: match[1],
      imageBase64: match[1].startsWith('data:') ? match[1] : undefined,
    });
  }
  
  // 移除图片标签后处理文本
  const cleanHtml = html.replace(/<img[^>]*>/g, '');
  
  // 提取段落
  const pRegex = /<p[^>]*>([\s\S]*?)<\/p>/g;
  let isCover = true;
  let count = 0;
  
  while ((match = pRegex.exec(cleanHtml)) !== null) {
    const content = match[1].replace(/<[^>]+>/g, '').trim();
    if (!content) continue;
    
    count++;
    if (count > 20) isCover = false;
    
    // 检测加粗
    const isBold = /<(strong|b)[^>]*>/i.test(match[1]);
    const isCenter = /text-align:\s*center/i.test(match[0]);
    
    if (isCover) {
      elements.push({
        type: 'cover',
        content,
        bold: isBold,
        alignment: isCenter ? 'center' : 'left',
      });
    } else if (isBold && content.length < 30) {
      elements.push({
        type: content.match(/^[0-9]+\.[0-9]+/) ? 'heading2' : 'heading1',
        content,
        bold: true,
      });
    } else {
      elements.push({
        type: 'body',
        content,
        bold: isBold,
        alignment: isCenter ? 'center' : 'left',
      });
    }
  }
  
  return elements;
}

// ============ Word 文档生成 ============

function cmToTwip(cm: number): number {
  return Math.round(cm * 567);
}

function ptToHalfPoint(pt: number): number {
  return Math.round(pt * 2);
}

/** 从 base64 提取图片数据 */
function extractImageData(base64: string): { data: Uint8Array; type: 'png' | 'jpg' | 'gif' } {
  const match = base64.match(/^data:image\/(png|jpeg|jpg|gif);base64,(.+)$/);
  if (!match) {
    return { data: new Uint8Array(), type: 'png' };
  }
  
  const type = match[1] === 'jpeg' ? 'jpg' : match[1] as 'png' | 'jpg' | 'gif';
  const binaryStr = atob(match[2]);
  const data = new Uint8Array(binaryStr.length);
  for (let i = 0; i < binaryStr.length; i++) {
    data[i] = binaryStr.charCodeAt(i);
  }
  
  return { data, type };
}

/** 生成格式化文档 */
export function generateFormattedDocument(
  elements: ParsedElement[],
  format: ThesisFormat
): Document {
  const children: Paragraph[] = [];
  
  for (const element of elements) {
    switch (element.type) {
      case 'cover':
        // 封面内容：保持原样，只调整基本格式
        children.push(new Paragraph({
          children: [
            new TextRun({
              text: element.content,
              font: element.bold ? '仿宋' : '仿宋',
              size: ptToHalfPoint(element.bold ? 16 : 15),
              bold: element.bold,
            }),
          ],
          alignment: element.alignment === 'center' ? AlignmentType.CENTER : AlignmentType.LEFT,
          spacing: { line: 300 },
        }));
        break;
        
      case 'image':
        // 图片：保留原样
        if (element.imageBase64) {
          const { data, type } = extractImageData(element.imageBase64);
          if (data.length > 0) {
            children.push(new Paragraph({
              children: [
                new ImageRun({
                  data,
                  transformation: { width: 400, height: 300 },
                  type,
                }),
              ],
              alignment: AlignmentType.CENTER,
            }));
          }
        }
        break;
        
      case 'heading1':
        // 一级标题
        children.push(new Paragraph({
          children: [
            new TextRun({
              text: element.content,
              font: format.headings.h1.fontFamily,
              size: ptToHalfPoint(format.headings.h1.fontSize),
              bold: format.headings.h1.bold,
            }),
          ],
          alignment: element.alignment === 'center' ? AlignmentType.CENTER : AlignmentType.LEFT,
          spacing: {
            before: format.headings.h1.spacingBefore,
            after: format.headings.h1.spacingAfter,
            line: ptToHalfPoint(format.body.lineSpacing * 12),
          },
        }));
        break;
        
      case 'heading2':
        // 二级标题
        children.push(new Paragraph({
          children: [
            new TextRun({
              text: element.content,
              font: format.headings.h2.fontFamily,
              size: ptToHalfPoint(format.headings.h2.fontSize),
              bold: format.headings.h2.bold,
            }),
          ],
          spacing: {
            before: format.headings.h2.spacingBefore,
            after: format.headings.h2.spacingAfter,
            line: ptToHalfPoint(format.body.lineSpacing * 12),
          },
        }));
        break;
        
      case 'heading3':
        // 三级标题
        children.push(new Paragraph({
          children: [
            new TextRun({
              text: element.content,
              font: format.headings.h3.fontFamily,
              size: ptToHalfPoint(format.headings.h3.fontSize),
              bold: format.headings.h3.bold,
            }),
          ],
          spacing: { line: ptToHalfPoint(format.body.lineSpacing * 12) },
        }));
        break;
        
      case 'body':
        // 正文
        const isEnglish = element.isEnglish || /[a-zA-Z]{3,}/.test(element.content);
        children.push(new Paragraph({
          children: [
            new TextRun({
              text: element.content,
              font: isEnglish ? format.english.fontFamily : format.body.fontFamily,
              size: ptToHalfPoint(isEnglish ? format.english.fontSize : format.body.fontSize),
              bold: element.bold,
              italics: element.italic,
            }),
          ],
          alignment: element.alignment === 'center' ? AlignmentType.CENTER : AlignmentType.LEFT,
          spacing: { line: ptToHalfPoint(format.body.lineSpacing * 12) },
          indent: element.alignment !== 'center' && !element.bold 
            ? { firstLine: cmToTwip(format.body.firstLineIndent * 0.5) } 
            : undefined,
        }));
        break;
        
      case 'break':
        // 换页
        children.push(new Paragraph({
          children: [new PageBreak()],
        }));
        break;
        
      case 'table':
        // 表格暂时用文本替代
        children.push(new Paragraph({
          children: [
            new TextRun({
              text: element.content,
              font: format.body.fontFamily,
              size: ptToHalfPoint(format.body.fontSize),
            }),
          ],
          spacing: { line: ptToHalfPoint(format.body.lineSpacing * 12) },
        }));
        break;
    }
  }
  
  // 创建文档
  const doc = new Document({
    sections: [{
      properties: {
        page: {
          size: {
            width: cmToTwip(format.page.width),
            height: cmToTwip(format.page.height),
          },
          margin: {
            top: cmToTwip(format.page.marginTop),
            bottom: cmToTwip(format.page.marginBottom),
            left: cmToTwip(format.page.marginLeft),
            right: cmToTwip(format.page.marginRight),
          },
        },
      },
      children,
    }],
  });
  
  return doc;
}

// ============ 导出功能 ============

export async function exportToBlob(
  elements: ParsedElement[],
  format: ThesisFormat
): Promise<Blob> {
  const doc = generateFormattedDocument(elements, format);
  return await Packer.toBlob(doc);
}

export async function downloadFormatted(
  elements: ParsedElement[],
  format: ThesisFormat,
  filename: string = '格式化论文.docx'
): Promise<void> {
  const blob = await exportToBlob(elements, format);
  saveAs(blob, filename);
}
