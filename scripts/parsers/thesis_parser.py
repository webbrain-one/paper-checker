#!/usr/bin/env python3
"""
论文内容解析器 - 从论文 docx 中提取语义结构
不依赖原样式，只提取内容
"""

import zipfile
import lxml.etree as ET
import re
from typing import Dict, List, Any, Optional
import sys
import os
import json

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from models.semantic import (
    ThesisStructure, CoverInfo, AbstractInfo, SectionInfo, 
    ParagraphInfo, ImageInfo, TableInfo, HeadingLevel
)


def parse_thesis(file_path: str) -> ThesisStructure:
    """解析论文文件，提取语义结构"""
    structure = ThesisStructure()
    
    # 先提取图片
    images_by_rid = extract_images(file_path)
    structure.images = list(images_by_rid.values())
    
    # 解析文档内容
    with zipfile.ZipFile(file_path, 'r') as zf:
        if 'word/document.xml' in zf.namelist():
            doc_xml = zf.read('word/document.xml')
            paragraphs = extract_paragraphs(doc_xml, images_by_rid)
            
            # 解析结构
            structure.cover = extract_cover(paragraphs)
            structure.abstract_cn, structure.abstract_en, remaining = extract_abstracts(paragraphs)
            structure.sections, structure.references, structure.acknowledgments = extract_sections(remaining)
            structure.tables = extract_tables(doc_xml)
    
    return structure


def extract_images(file_path: str) -> Dict[str, ImageInfo]:
    """从 docx 中提取所有图片"""
    images = {}
    
    with zipfile.ZipFile(file_path, 'r') as zf:
        # 读取关系文件
        rels_path = 'word/_rels/document.xml.rels'
        if rels_path not in zf.namelist():
            return images
        
        rels_bytes = zf.read(rels_path)
        rels_root = ET.fromstring(rels_bytes)
        
        ns = {'r': 'http://schemas.openxmlformats.org/package/2006/relationships'}
        
        for rel in rels_root.findall('.//r:Relationship', ns):
            rel_id = rel.get('Id')
            target = rel.get('Target')
            rel_type = rel.get('Type', '')
            
            if 'image' in rel_type.lower():
                image_path = f'word/{target}' if not target.startswith('/') else target[1:]
                
                if image_path in zf.namelist():
                    image_data = zf.read(image_path)
                    content_type = get_content_type(target)
                    
                    images[rel_id] = ImageInfo(
                        data=image_data,
                        content_type=content_type,
                        filename=os.path.basename(target),
                    )
    
    return images


def get_content_type(filename: str) -> str:
    """根据文件名推断 content type"""
    ext = filename.lower().split('.')[-1]
    types = {
        'png': 'image/png',
        'jpg': 'image/jpeg',
        'jpeg': 'image/jpeg',
        'gif': 'image/gif',
        'bmp': 'image/bmp',
        'emf': 'image/x-emf',
        'wmf': 'image/x-wmf',
    }
    return types.get(ext, 'image/png')


def extract_paragraphs(doc_xml: bytes, images_by_rid: Dict[str, ImageInfo]) -> List[Dict]:
    """从 document.xml 提取段落"""
    root = ET.fromstring(doc_xml)
    ns = {'w': 'http://schemas.openxmlformats.org/wordprocessingml/2006/main'}
    
    paragraphs = []
    
    for p_elem in root.findall('.//w:p', ns):
        # 提取文本
        text_parts = []
        for t_elem in p_elem.findall('.//w:t', ns):
            if t_elem.text:
                text_parts.append(t_elem.text)
        
        text = ''.join(text_parts).strip()
        
        # 提取格式信息
        is_bold = False
        is_center = False
        
        pPr = p_elem.find('.//w:pPr', ns)
        if pPr is not None:
            jc = pPr.find('.//w:jc', ns)
            if jc is not None:
                val = jc.get('{http://schemas.openxmlformats.org/wordprocessingml/2006/main}val', '')
                if val == 'center':
                    is_center = True
        
        rPr = p_elem.find('.//w:rPr', ns)
        if rPr is not None:
            b = rPr.find('.//w:b', ns)
            if b is not None:
                is_bold = True
        
        # 提取图片
        images = []
        for drawing in p_elem.findall('.//w:drawing', ns):
            for blip in drawing.findall('.//{http://schemas.openxmlformats.org/drawingml/2006/main}blip'):
                embed = blip.get('{http://schemas.openxmlformats.org/officeDocument/2006/relationships}embed')
                if embed and embed in images_by_rid:
                    images.append(images_by_rid[embed])
        
        paragraphs.append({
            'text': text,
            'is_bold': is_bold,
            'is_center': is_center,
            'images': images,
            'element': p_elem,
        })
    
    return paragraphs


def is_format_instruction(text: str) -> bool:
    """检查是否是格式说明"""
    keywords = [
        '楷体', '宋体', '黑体', '仿宋', 'Times New Roman',
        '五号', '四号', '三号', '二号', '小三', '小四',
        '加粗', '居中', '段前', '段后', '空一行', '空两行',
        '行距', '缩进', '页码', '页眉', '页脚',
        '1.5倍', '单倍', '双倍',
    ]
    return any(kw in text for kw in keywords)


def is_likely_caption(text: str) -> bool:
    """检查是否是图注"""
    return bool(re.match(r'^(图|Figure|Fig\.?|表|Table)\s*\d', text, re.IGNORECASE))


def extract_cover(paragraphs: List[Dict]) -> CoverInfo:
    """提取封面信息"""
    cover = CoverInfo()
    
    for i, para in enumerate(paragraphs[:30]):  # 封面通常在前30段
        text = para['text']
        
        if is_format_instruction(text) or len(text) > 100:
            continue
        
        # 提取各字段
        if '题' in text and '目' in text and not cover.title:
            parts = re.split(r'[目：:]\s*', text, 1)
            if len(parts) > 1 and parts[1].strip():
                cover.title = parts[1].strip()
        
        if '学' in text and '院' in text and not cover.college:
            parts = re.split(r'[院：:]\s*', text, 1)
            if len(parts) > 1 and parts[1].strip():
                cover.college = parts[1].strip()
        
        if '专' in text and '业' in text and not cover.major:
            parts = re.split(r'[业：:]\s*', text, 1)
            if len(parts) > 1 and parts[1].strip():
                cover.major = parts[1].strip()
        
        if '姓' in text and '名' in text and not cover.student_name:
            parts = re.split(r'[名：:]\s*', text, 1)
            if len(parts) > 1 and parts[1].strip():
                cover.student_name = parts[1].strip()
        
        if '学' in text and '号' in text and not cover.student_id:
            parts = re.split(r'[号：:]\s*', text, 1)
            if len(parts) > 1 and parts[1].strip():
                cover.student_id = parts[1].strip()
        
        if ('指导教师' in text or '导师' in text) and not cover.supervisor:
            parts = re.split(r'(?:指导教师|导师)[：:]\s*', text, 1)
            if len(parts) > 1 and parts[1].strip():
                cover.supervisor = parts[1].strip()
        
        if '学习年限' in text and not cover.study_period:
            parts = re.split(r'[限：:]\s*', text, 1)
            if len(parts) > 1 and parts[1].strip():
                cover.study_period = parts[1].strip()
        
        if '申请学位' in text and not cover.degree:
            parts = re.split(r'[位：:]\s*', text, 1)
            if len(parts) > 1 and parts[1].strip():
                cover.degree = parts[1].strip()
        
        # 检测标题（第一段非字段长文本）
        if not cover.title and len(text) > 10 and i < 20:
            if not any(kw in text for kw in ['题', '学', '专', '姓', '号', '指导', '年', '月', '届']):
                cover.title = text
    
    return cover


def extract_abstracts(paragraphs: List[Dict]):
    """提取中英文摘要"""
    cn = AbstractInfo()
    en = AbstractInfo()
    remaining = []
    
    section = 'before'
    cn_content = []
    en_content = []
    
    for para in paragraphs:
        text = para['text']
        
        if is_format_instruction(text):
            if section not in ['cn', 'en']:
                remaining.append(para)
            continue
        
        # 检测摘要开始
        if section == 'before' and (text == '摘要' or text.startswith('摘') and '要' in text and len(text) < 15):
            cn.title = text
            section = 'cn'
            continue
        
        # 检测中文关键词
        if section == 'cn' and text.startswith('关键词'):
            kw = re.sub(r'^关键词[:：]?\s*', '', text)
            cn.keywords = [k.strip() for k in re.split(r'[;；,，]', kw) if k.strip()]
            continue
        
        # 检测英文摘要开始
        if text.lower().startswith('abstract') or text == '英文摘要':
            if cn_content:
                cn.content = '\n'.join(cn_content)
            en.title = text
            section = 'en'
            continue
        
        # 检测英文关键词
        if section == 'en' and text.lower().startswith('keywords'):
            kw = re.sub(r'^keywords[:：]?\s*', '', text, flags=re.IGNORECASE)
            en.keywords = [k.strip() for k in re.split(r'[;；]', kw) if k.strip()]
            continue
        
        # 检测摘要结束
        if section in ['cn', 'en'] and (
            re.match(r'^[0-9]+[\.\s]', text) or
            text.startswith('一、') or
            text in ['引言', '参考文献', '致谢']
        ):
            if section == 'en' and en_content:
                en.content = '\n'.join(en_content)
            section = 'after'
            remaining.append(para)
            continue
        
        # 收集内容
        if section == 'cn' and not is_format_instruction(text):
            cn_content.append(text)
        elif section == 'en' and not is_format_instruction(text):
            en_content.append(text)
        elif section == 'after':
            remaining.append(para)
        elif section == 'before':
            remaining.append(para)
    
    # 处理最后的内容
    if section == 'en' and en_content:
        en.content = '\n'.join(en_content)
    elif section == 'cn' and cn_content:
        cn.content = '\n'.join(cn_content)
    
    return cn, en, remaining


def extract_sections(paragraphs: List[Dict]):
    """提取章节结构"""
    sections = []
    references = []
    acknowledgments = ""
    
    current_section = None
    current_paragraphs = []
    section_type = 'body'
    
    for para in paragraphs:
        text = para['text']
        
        if is_format_instruction(text):
            continue
        
        # 检测参考文献
        if text == '参考文献' or text.startswith('参考文献'):
            if current_section:
                current_section.paragraphs = current_paragraphs
                sections.append(current_section)
                current_section = None
                current_paragraphs = []
            section_type = 'references'
            continue
        
        # 检测致谢
        if text in ['致谢', '致 谢'] or text.startswith('致谢'):
            if current_section:
                current_section.paragraphs = current_paragraphs
                sections.append(current_section)
                current_section = None
                current_paragraphs = []
            section_type = 'acknowledgments'
            continue
        
        # 处理不同区域
        if section_type == 'references':
            if (re.match(r'^\[[0-9]+\]', text) or len(text) > 20) and not is_format_instruction(text):
                references.append(text)
            continue
        
        if section_type == 'acknowledgments':
            if not is_format_instruction(text):
                acknowledgments += (acknowledgments + '\n' if acknowledgments else '') + text
            continue
        
        # 检测一级标题
        if re.match(r'^[0-9]+[\.\s]+[^\s]{2,}', text) or re.match(r'^[一二三四五六七八九十]+[\.\s、]+[^\s]{2,}', text):
            if current_section:
                current_section.paragraphs = current_paragraphs
                sections.append(current_section)
            current_section = SectionInfo(level=HeadingLevel.H1, title=text)
            current_paragraphs = []
            continue
        
        # 检测二级标题
        if re.match(r'^[0-9]+\.[0-9]+\s+[^\s]{2,}', text):
            if current_section:
                current_section.paragraphs = current_paragraphs
                sections.append(current_section)
            current_section = SectionInfo(level=HeadingLevel.H2, title=text)
            current_paragraphs = []
            continue
        
        # 检测三级标题
        if re.match(r'^[0-9]+\.[0-9]+\.[0-9]+\s+[^\s]{2,}', text):
            if current_section:
                current_section.paragraphs = current_paragraphs
                sections.append(current_section)
            current_section = SectionInfo(level=HeadingLevel.H3, title=text)
            current_paragraphs = []
            continue
        
        # 正文内容
        if not is_format_instruction(text) and text:
            p_info = ParagraphInfo(
                text=text,
                images=para.get('images', []),
                is_caption=is_likely_caption(text),
            )
            
            if current_section:
                current_paragraphs.append(p_info)
            else:
                # 没有标题，创建默认章节
                if not sections:
                    current_section = SectionInfo(level=HeadingLevel.H1, title='正文')
                    current_paragraphs = [p_info]
    
    # 保存最后一个章节
    if current_section:
        current_section.paragraphs = current_paragraphs
        sections.append(current_section)
    
    return sections, references, acknowledgments


def extract_tables(doc_xml: bytes) -> List[TableInfo]:
    """提取表格"""
    root = ET.fromstring(doc_xml)
    ns = {'w': 'http://schemas.openxmlformats.org/wordprocessingml/2006/main'}
    
    tables = []
    
    for tbl in root.findall('.//w:tbl', ns):
        rows = []
        for tr in tbl.findall('.//w:tr', ns):
            cells = []
            for tc in tr.findall('.//w:tc', ns):
                cell_text = []
                for t in tc.findall('.//w:t', ns):
                    if t.text:
                        cell_text.append(t.text)
                cells.append(''.join(cell_text).strip())
            if cells:
                rows.append(cells)
        if rows:
            tables.append(TableInfo(rows=rows))
    
    return tables


# ============ 主程序 ============

def main():
    if len(sys.argv) < 2:
        print("Usage: python thesis_parser.py <thesis_file>")
        sys.exit(1)
    
    thesis_file = sys.argv[1]
    
    try:
        print(f"解析论文: {thesis_file}")
        structure = parse_thesis(thesis_file)
        
        print("\n=== 论文语义结构 ===")
        print(json.dumps(structure.to_dict(), ensure_ascii=False, indent=2))
        
        print(f"\n=== 统计信息 ===")
        print(f"图片数量: {len(structure.images)}")
        print(f"章节数量: {len(structure.sections)}")
        print(f"表格数量: {len(structure.tables)}")
        print(f"参考文献: {len(structure.references)}")
        
        print("\n✅ 论文解析完成!")
        
    except Exception as e:
        print(f"❌ 解析失败: {e}")
        import traceback
        traceback.print_exc()
        sys.exit(1)


if __name__ == '__main__':
    main()
