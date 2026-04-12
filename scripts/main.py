#!/usr/bin/env python3
"""
论文格式化系统 v8 - 正确架构
1. 从模板提取样式规则
2. 从论文提取内容结构
3. 用样式规则渲染内容
"""

import sys
import os
import json
import zipfile
import re
from io import BytesIO
from dataclasses import dataclass, field, asdict
from typing import List, Dict, Optional, Any

# 添加路径
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from docx import Document
from docx.shared import Pt, Cm, RGBColor, Emu
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.oxml.ns import qn


# ============ 数据模型 ============

@dataclass
class CoverInfo:
    title: str = ""
    college: str = ""
    major: str = ""
    student_name: str = ""
    student_id: str = ""
    study_period: str = ""
    supervisor: str = ""
    degree: str = ""
    date: str = ""

@dataclass
class AbstractInfo:
    title: str = ""
    content: str = ""
    keywords: List[str] = field(default_factory=list)

@dataclass
class ImageInfo:
    data: bytes
    content_type: str = "image/png"

@dataclass
class ParagraphInfo:
    text: str
    images: List[ImageInfo] = field(default_factory=list)
    is_bold: bool = False
    is_center: bool = False

@dataclass
class SectionInfo:
    level: int  # 1, 2, 3
    title: str
    paragraphs: List[ParagraphInfo] = field(default_factory=list)

@dataclass
class ThesisStructure:
    cover: CoverInfo = field(default_factory=CoverInfo)
    abstract_cn: AbstractInfo = field(default_factory=AbstractInfo)
    abstract_en: AbstractInfo = field(default_factory=AbstractInfo)
    sections: List[SectionInfo] = field(default_factory=list)
    references: List[str] = field(default_factory=list)
    acknowledgments: str = ""
    images: List[ImageInfo] = field(default_factory=list)

@dataclass
class StyleRules:
    """从模板提取的样式规则"""
    page_width_cm: float = 21.0
    page_height_cm: float = 29.7
    margin_top_cm: float = 2.5
    margin_bottom_cm: float = 2.5
    margin_left_cm: float = 2.5
    margin_right_cm: float = 2.0
    
    body_font: str = "宋体"
    body_size_pt: float = 10.5
    body_line_spacing: float = 1.5
    body_first_indent_pt: float = 21.0
    
    h1_font: str = "黑体"
    h1_size_pt: float = 10.5
    h1_bold: bool = True
    
    h2_font: str = "楷体"
    h2_size_pt: float = 10.5
    h2_bold: bool = True
    
    abstract_font: str = "楷体"
    abstract_size_pt: float = 10.5


# ============ 模板样式提取 ============

def extract_styles_from_template(template_path: str) -> StyleRules:
    """从模板中提取样式规则"""
    rules = StyleRules()
    
    with zipfile.ZipFile(template_path, 'r') as zf:
        # 从 document.xml 提取页面设置
        if 'word/document.xml' in zf.namelist():
            doc_xml = zf.read('word/document.xml').decode('utf-8')
            
            # 提取页面尺寸
            pg_sz_match = re.search(r'<w:pgSz[^>]*w:w="([^"]*)"[^>]*w:h="([^"]*)"', doc_xml)
            if pg_sz_match:
                rules.page_width_cm = float(pg_sz_match.group(1)) / 567
                rules.page_height_cm = float(pg_sz_match.group(2)) / 567
            
            # 提取页边距
            pg_mar_match = re.search(r'<w:pgMar[^>]*w:top="([^"]*)"[^>]*w:right="([^"]*)"[^>]*w:bottom="([^"]*)"[^>]*w:left="([^"]*)"', doc_xml)
            if pg_mar_match:
                rules.margin_top_cm = float(pg_mar_match.group(1)) / 567
                rules.margin_right_cm = float(pg_mar_match.group(2)) / 567
                rules.margin_bottom_cm = float(pg_mar_match.group(3)) / 567
                rules.margin_left_cm = float(pg_mar_match.group(4)) / 567
    
    return rules


# ============ 论文内容提取 ============

def is_format_instruction(text: str) -> bool:
    """检查是否是格式说明"""
    keywords = ['楷体', '宋体', '黑体', '五号', '四号', '三号', '加粗', '居中', '行距', '缩进']
    return any(kw in text for kw in keywords)

def parse_thesis(thesis_path: str) -> ThesisStructure:
    """解析论文内容"""
    structure = ThesisStructure()
    
    # 提取图片
    images = extract_images(thesis_path)
    structure.images = images
    
    # 解析文档
    doc = Document(thesis_path)
    paragraphs = [p.text.strip() for p in doc.paragraphs if p.text.strip()]
    
    # 提取封面
    structure.cover = extract_cover(paragraphs)
    
    # 提取摘要
    cn, en, remaining = extract_abstracts(paragraphs)
    structure.abstract_cn = cn
    structure.abstract_en = en
    
    # 提取章节
    sections, refs, acks = extract_sections(remaining)
    structure.sections = sections
    structure.references = refs
    structure.acknowledgments = acks
    
    return structure

def extract_images(docx_path: str) -> List[ImageInfo]:
    """提取图片"""
    images = []
    
    with zipfile.ZipFile(docx_path, 'r') as zf:
        # 读取关系文件
        rels_path = 'word/_rels/document.xml.rels'
        if rels_path not in zf.namelist():
            return images
        
        rels_xml = zf.read(rels_path).decode('utf-8')
        
        # 找到所有图片关系
        for match in re.finditer(r'Type="[^"]*image[^"]*"[^>]*Target="([^"]*)"', rels_xml):
            target = match.group(1)
            image_path = f'word/{target}'
            
            if image_path in zf.namelist():
                image_data = zf.read(image_path)
                ext = target.split('.')[-1].lower()
                content_type = f'image/{ext}' if ext in ['png', 'jpg', 'jpeg', 'gif'] else 'image/png'
                images.append(ImageInfo(data=image_data, content_type=content_type))
    
    return images

def extract_cover(paragraphs: List[str]) -> CoverInfo:
    """提取封面"""
    cover = CoverInfo()
    
    for i, text in enumerate(paragraphs[:30]):
        if is_format_instruction(text) or len(text) > 100:
            continue
        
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
        
        if re.search(r'[0-9一二三四五六七八九十]+年', text) or '月' in text:
            if len(text) < 20 and not cover.date:
                cover.date = text
    
    return cover

def extract_abstracts(paragraphs: List[str]):
    """提取摘要"""
    cn = AbstractInfo()
    en = AbstractInfo()
    remaining = []
    
    section = 'before'
    cn_content = []
    en_content = []
    
    for text in paragraphs:
        if is_format_instruction(text):
            if section not in ['cn', 'en']:
                remaining.append(text)
            continue
        
        if section == 'before' and (text == '摘要' or text.startswith('摘') and '要' in text and len(text) < 15):
            cn.title = text
            section = 'cn'
            continue
        
        if section == 'cn' and text.startswith('关键词'):
            kw = re.sub(r'^关键词[:：]?\s*', '', text)
            cn.keywords = [k.strip() for k in re.split(r'[;；,，]', kw) if k.strip()]
            continue
        
        if text.lower().startswith('abstract') or text == '英文摘要':
            if cn_content:
                cn.content = '\n'.join(cn_content)
            en.title = text
            section = 'en'
            continue
        
        if section == 'en' and text.lower().startswith('keywords'):
            kw = re.sub(r'^keywords[:：]?\s*', '', text, flags=re.IGNORECASE)
            en.keywords = [k.strip() for k in re.split(r'[;；]', kw) if k.strip()]
            continue
        
        if section in ['cn', 'en'] and (re.match(r'^[0-9]+[\.\s]', text) or text in ['引言', '参考文献', '致谢']):
            if section == 'en' and en_content:
                en.content = '\n'.join(en_content)
            section = 'after'
            remaining.append(text)
            continue
        
        if section == 'cn' and not is_format_instruction(text):
            cn_content.append(text)
        elif section == 'en' and not is_format_instruction(text):
            en_content.append(text)
        elif section == 'after':
            remaining.append(text)
        elif section == 'before':
            remaining.append(text)
    
    if section == 'en' and en_content:
        en.content = '\n'.join(en_content)
    elif section == 'cn' and cn_content:
        cn.content = '\n'.join(cn_content)
    
    return cn, en, remaining

def extract_sections(paragraphs: List[str]):
    """提取章节"""
    sections = []
    references = []
    acknowledgments = ""
    
    current_section = None
    current_paragraphs = []
    section_type = 'body'
    
    for text in paragraphs:
        if is_format_instruction(text):
            continue
        
        if text == '参考文献' or text.startswith('参考文献'):
            if current_section:
                current_section.paragraphs = [ParagraphInfo(text=p) for p in current_paragraphs]
                sections.append(current_section)
                current_section = None
                current_paragraphs = []
            section_type = 'references'
            continue
        
        if text in ['致谢', '致 谢'] or text.startswith('致谢'):
            if current_section:
                current_section.paragraphs = [ParagraphInfo(text=p) for p in current_paragraphs]
                sections.append(current_section)
                current_section = None
                current_paragraphs = []
            section_type = 'acknowledgments'
            continue
        
        if section_type == 'references':
            if re.match(r'^\[[0-9]+\]', text) or len(text) > 20:
                references.append(text)
            continue
        
        if section_type == 'acknowledgments':
            acknowledgments += (acknowledgments + '\n' if acknowledgments else '') + text
            continue
        
        # 检测标题
        if re.match(r'^[0-9]+[\.\s]+[^\s]{2,}', text) or re.match(r'^[一二三四五六七八九十]+[\.\s、]+[^\s]{2,}', text):
            if current_section:
                current_section.paragraphs = [ParagraphInfo(text=p) for p in current_paragraphs]
                sections.append(current_section)
            current_section = SectionInfo(level=1, title=text)
            current_paragraphs = []
            continue
        
        if re.match(r'^[0-9]+\.[0-9]+\s+[^\s]{2,}', text):
            if current_section:
                current_section.paragraphs = [ParagraphInfo(text=p) for p in current_paragraphs]
                sections.append(current_section)
            current_section = SectionInfo(level=2, title=text)
            current_paragraphs = []
            continue
        
        if text and not is_format_instruction(text):
            if current_section:
                current_paragraphs.append(text)
            else:
                if not sections:
                    current_section = SectionInfo(level=1, title='正文')
                    current_paragraphs = [text]
    
    if current_section:
        current_section.paragraphs = [ParagraphInfo(text=p) for p in current_paragraphs]
        sections.append(current_section)
    
    return sections, references, acknowledgments


# ============ 文档渲染 ============

def render_thesis(thesis: ThesisStructure, styles: StyleRules, output_path: str):
    """渲染论文"""
    doc = Document()
    
    # 设置页面
    section = doc.sections[0]
    section.page_width = Cm(styles.page_width_cm)
    section.page_height = Cm(styles.page_height_cm)
    section.top_margin = Cm(styles.margin_top_cm)
    section.bottom_margin = Cm(styles.margin_bottom_cm)
    section.left_margin = Cm(styles.margin_left_cm)
    section.right_margin = Cm(styles.margin_right_cm)
    
    # 设置默认样式
    style = doc.styles['Normal']
    style.font.name = styles.body_font
    style.font.size = Pt(styles.body_size_pt)
    style.paragraph_format.line_spacing = styles.body_line_spacing
    
    # 添加封面
    add_cover(doc, thesis.cover)
    
    # 分页
    doc.add_page_break()
    
    # 添加中文摘要
    add_abstract(doc, thesis.abstract_cn, styles, is_english=False)
    
    # 添加英文摘要
    add_abstract(doc, thesis.abstract_en, styles, is_english=True)
    
    # 分页
    doc.add_page_break()
    
    # 添加章节
    for section_info in thesis.sections:
        add_section(doc, section_info, styles)
    
    # 添加参考文献
    if thesis.references:
        add_references(doc, thesis.references, styles)
    
    # 添加致谢
    if thesis.acknowledgments:
        add_acknowledgments(doc, thesis.acknowledgments, styles)
    
    # 保存
    doc.save(output_path)

def add_cover(doc: Document, cover: CoverInfo):
    """添加封面"""
    # 标题
    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    run = p.add_run('2024届本科生毕业论文（设计）')
    run.font.name = '仿宋'
    run.font.size = Pt(16)
    run.bold = True
    
    # 空行
    doc.add_paragraph()
    
    # 封面字段
    fields = [
        ('题　　目', cover.title),
        ('学　　院', cover.college),
        ('专　　业', cover.major),
        ('姓　　名', cover.student_name),
        ('学　　号', cover.student_id),
        ('学习年限', cover.study_period),
        ('指导教师', cover.supervisor),
        ('申请学位', cover.degree),
    ]
    
    for label, value in fields:
        p = doc.add_paragraph()
        run_label = p.add_run(label + '　')
        run_label.font.name = '仿宋'
        run_label.font.size = Pt(16)
        run_label.bold = True
        
        run_value = p.add_run(value or '____________________')
        run_value.font.name = '仿宋'
        run_value.font.size = Pt(15)
    
    # 空行
    doc.add_paragraph()
    doc.add_paragraph()
    
    # 日期
    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    run = p.add_run(cover.date or '二○二四年五月')
    run.font.name = '宋体'
    run.font.size = Pt(15)

def add_abstract(doc: Document, abstract: AbstractInfo, styles: StyleRules, is_english: bool):
    """添加摘要"""
    # 标题
    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    title_text = abstract.title or ('Abstract' if is_english else '摘　要')
    run = p.add_run(title_text)
    run.font.name = 'Times New Roman' if is_english else '黑体'
    run.font.size = Pt(14 if is_english else 22)
    run.bold = True
    
    # 内容
    if abstract.content:
        p = doc.add_paragraph()
        run = p.add_run(abstract.content)
        run.font.name = 'Times New Roman' if is_english else styles.abstract_font
        run.font.size = Pt(styles.abstract_size_pt)
        p.paragraph_format.line_spacing = 1.5
    
    # 关键词
    if abstract.keywords:
        p = doc.add_paragraph()
        label_text = 'Keywords: ' if is_english else '关键词：'
        run_label = p.add_run(label_text)
        run_label.font.name = 'Times New Roman' if is_english else '黑体'
        run_label.font.size = Pt(10.5)
        run_label.bold = True
        
        kw_text = '; '.join(abstract.keywords) if is_english else '；'.join(abstract.keywords)
        run_kw = p.add_run(kw_text)
        run_kw.font.name = 'Times New Roman' if is_english else styles.abstract_font
        run_kw.font.size = Pt(10.5)

def add_section(doc: Document, section: SectionInfo, styles: StyleRules):
    """添加章节"""
    # 标题
    p = doc.add_paragraph()
    
    if section.level == 1:
        font_name = styles.h1_font
        font_size = styles.h1_size_pt
        bold = styles.h1_bold
        p.paragraph_format.space_before = Pt(12)
    elif section.level == 2:
        font_name = styles.h2_font
        font_size = styles.h2_size_pt
        bold = styles.h2_bold
    else:
        font_name = styles.h2_font
        font_size = styles.h2_size_pt
        bold = styles.h2_bold
    
    run = p.add_run(section.title)
    run.font.name = font_name
    run.font.size = Pt(font_size)
    run.bold = bold
    
    # 内容
    for para_info in section.paragraphs:
        if isinstance(para_info, ParagraphInfo):
            text = para_info.text
        else:
            text = para_info
        
        if text:
            p = doc.add_paragraph()
            run = p.add_run(text)
            run.font.name = styles.body_font
            run.font.size = Pt(styles.body_size_pt)
            p.paragraph_format.line_spacing = styles.body_line_spacing
            p.paragraph_format.first_line_indent = Pt(styles.body_first_indent_pt)

def add_references(doc: Document, references: List[str], styles: StyleRules):
    """添加参考文献"""
    p = doc.add_paragraph()
    run = p.add_run('参考文献')
    run.font.name = styles.h1_font
    run.font.size = Pt(styles.h1_size_pt)
    run.bold = True
    p.paragraph_format.space_before = Pt(24)
    
    for ref in references:
        p = doc.add_paragraph()
        run = p.add_run(ref)
        run.font.name = styles.body_font
        run.font.size = Pt(styles.body_size_pt)
        p.paragraph_format.line_spacing = 1.5

def add_acknowledgments(doc: Document, content: str, styles: StyleRules):
    """添加致谢"""
    p = doc.add_paragraph()
    run = p.add_run('致　谢')
    run.font.name = styles.h1_font
    run.font.size = Pt(styles.h1_size_pt)
    run.bold = True
    p.paragraph_format.space_before = Pt(24)
    
    p = doc.add_paragraph()
    run = p.add_run(content)
    run.font.name = styles.body_font
    run.font.size = Pt(styles.body_size_pt)
    p.paragraph_format.line_spacing = 1.5
    p.paragraph_format.first_line_indent = Pt(21)


# ============ 主程序 ============

def main():
    if len(sys.argv) < 4:
        print("用法: python main.py <模板文件> <论文文件> <输出文件>")
        sys.exit(1)
    
    template_file = sys.argv[1]
    thesis_file = sys.argv[2]
    output_file = sys.argv[3]
    
    try:
        print("=" * 50)
        print("论文格式化系统 v8")
        print("=" * 50)
        
        # 1. 提取模板样式
        print(f"\n[1/3] 提取模板样式...")
        styles = extract_styles_from_template(template_file)
        print(f"  ✅ 页面: {styles.page_width_cm:.1f} x {styles.page_height_cm:.1f} cm")
        print(f"  ✅ 页边距: 上{styles.margin_top_cm:.1f} 下{styles.margin_bottom_cm:.1f} 左{styles.margin_left_cm:.1f} 右{styles.margin_right_cm:.1f} cm")
        
        # 2. 解析论文内容
        print(f"\n[2/3] 解析论文内容...")
        thesis = parse_thesis(thesis_file)
        print(f"  ✅ 标题: {thesis.cover.title[:30] if thesis.cover.title else '未识别'}")
        print(f"  ✅ 章节: {len(thesis.sections)}")
        print(f"  ✅ 图片: {len(thesis.images)}")
        print(f"  ✅ 参考文献: {len(thesis.references)}")
        
        # 3. 渲染文档
        print(f"\n[3/3] 渲染文档...")
        render_thesis(thesis, styles, output_file)
        
        file_size = os.path.getsize(output_file)
        print(f"  ✅ 文件大小: {file_size / 1024:.1f} KB")
        
        print("\n" + "=" * 50)
        print("✅ 处理完成!")
        print(f"输出: {output_file}")
        print("=" * 50)
        
    except Exception as e:
        print(f"\n❌ 处理失败: {e}")
        import traceback
        traceback.print_exc()
        sys.exit(1)


if __name__ == '__main__':
    main()
