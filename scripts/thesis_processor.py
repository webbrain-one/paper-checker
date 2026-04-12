#!/usr/bin/env python3
"""
论文格式化处理脚本 v6 - 完整图片支持
支持：
- 模板中的固定图片（校徽等）
- 论文正文中的图片（实验图、SEM图等）
- 图片和图注的对应关系
- 图片顺序和位置保留
"""

import json
import sys
import os
import re
import zipfile
import shutil
from pathlib import Path
from typing import Dict, List, Any, Optional, Tuple
from dataclasses import dataclass, field, asdict
from docx import Document
from docx.shared import Pt, Cm, Twips, RGBColor, Inches, Emu
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.oxml.ns import qn, nsmap
from docx.oxml import parse_xml
import lxml.etree as ET


# ============ 数据结构 ============

@dataclass
class ImageData:
    """图片数据"""
    image_id: str  # rId 如 rId5
    filename: str  # image1.jpeg
    content_type: str  # image/jpeg
    data: bytes  # 图片二进制数据
    width: Optional[int] = None  # 宽度 (EMU)
    height: Optional[int] = None  # 高度 (EMU)
    paragraph_index: int = -1  # 所在段落索引


@dataclass
class ParagraphData:
    """段落数据"""
    text: str
    is_bold: bool = False
    alignment: str = "left"
    images: List[ImageData] = field(default_factory=list)  # 该段落中的图片
    is_image_caption: bool = False  # 是否是图注


@dataclass
class CoverInfo:
    title: str = ""
    english_title: str = ""
    college: str = ""
    major: str = ""
    student_name: str = ""
    student_id: str = ""
    supervisor: str = ""
    date: str = ""
    logo_image: Optional[ImageData] = None  # 封面校徽


@dataclass
class AbstractSection:
    title: str = ""
    content: str = ""
    keywords: List[str] = field(default_factory=list)


@dataclass
class Chapter:
    level: int = 1
    title: str = ""
    content: List[ParagraphData] = field(default_factory=list)


@dataclass
class ThesisStructure:
    cover: CoverInfo = field(default_factory=CoverInfo)
    abstract_cn: AbstractSection = field(default_factory=AbstractSection)
    abstract_en: AbstractSection = field(default_factory=AbstractSection)
    chapters: List[Chapter] = field(default_factory=list)
    references: List[str] = field(default_factory=list)
    acknowledgments: str = ""
    all_images: List[ImageData] = field(default_factory=list)  # 所有图片


# ============ 格式说明检测 ============

def is_format_instruction(text: str) -> bool:
    """检查是否是格式说明（而非实际内容）"""
    format_keywords = [
        '楷体', '宋体', '黑体', '仿宋', 'Times New Roman',
        '五号', '四号', '三号', '二号', '小三', '小四',
        '加粗', '居中', '段前', '段后', '空一行', '空两行',
        '行距', '缩进', '页码', '页眉', '页脚',
        '字母数字', '1.5倍', '单倍', '双倍',
        '冒号后', '分号隔开', '首字母', '大写',
    ]
    return any(kw in text for kw in format_keywords)


def is_likely_caption(text: str) -> bool:
    """检查是否可能是图注/表注"""
    # 图注通常以"图"或"Figure"开头，后面跟数字
    if re.match(r'^(图|Figure|Fig\.?)\s*\d', text, re.IGNORECASE):
        return True
    # 表注通常以"表"或"Table"开头
    if re.match(r'^(表|Table|Tab\.?)\s*\d', text, re.IGNORECASE):
        return True
    return False


# ============ 第一步：解析原论文 ============

def parse_thesis(file_path: str) -> ThesisStructure:
    """解析原论文，提取语义结构和图片"""
    
    # 先用 zipfile 提取图片数据
    images_by_rid = extract_images_from_docx(file_path)
    
    # 用 python-docx 解析文档结构
    doc = Document(file_path)
    
    structure = ThesisStructure()
    structure.all_images = list(images_by_rid.values())
    
    # 解析段落，关联图片
    paragraphs = extract_paragraphs_with_images(doc, images_by_rid)
    
    # 识别封面信息
    structure.cover = extract_cover(paragraphs)
    
    # 识别摘要
    abstract_result = extract_abstracts(paragraphs)
    structure.abstract_cn = abstract_result['cn']
    structure.abstract_en = abstract_result['en']
    remaining = abstract_result['remaining']
    
    # 识别章节
    chapter_result = extract_chapters(remaining)
    structure.chapters = chapter_result['chapters']
    structure.references = chapter_result['references']
    structure.acknowledgments = chapter_result['acknowledgments']
    
    return structure


def extract_images_from_docx(file_path: str) -> Dict[str, ImageData]:
    """从 docx 文件中提取所有图片"""
    images = {}
    
    with zipfile.ZipFile(file_path, 'r') as zf:
        # 读取 document.xml.rels 获取图片关系（用 bytes 而非 string）
        rels_bytes = zf.read('word/_rels/document.xml.rels')
        rels_root = ET.fromstring(rels_bytes)
        
        # 命名空间
        ns = {'r': 'http://schemas.openxmlformats.org/package/2006/relationships'}
        
        for rel in rels_root.findall('.//r:Relationship', ns):
            rel_id = rel.get('Id')
            target = rel.get('Target')
            rel_type = rel.get('Type', '')
            
            # 只处理图片关系
            if 'image' in rel_type.lower():
                image_path = f'word/{target}' if not target.startswith('/') else target[1:]
                
                if image_path in zf.namelist():
                    image_data = zf.read(image_path)
                    content_type = get_content_type(target)
                    
                    images[rel_id] = ImageData(
                        image_id=rel_id,
                        filename=os.path.basename(target),
                        content_type=content_type,
                        data=image_data,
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


def extract_paragraphs_with_images(doc: Document, images_by_rid: Dict[str, ImageData]) -> List[ParagraphData]:
    """提取段落，关联其中的图片"""
    paragraphs = []
    
    for i, para in enumerate(doc.paragraphs):
        text = para.text.strip()
        
        # 创建段落数据
        p_data = ParagraphData(
            text=text,
            is_bold=any(run.bold for run in para.runs if run.text.strip()),
            alignment='center' if para.alignment == WD_ALIGN_PARAGRAPH.CENTER else 'left',
            is_image_caption=is_likely_caption(text),
        )
        
        # 查找该段落中的图片
        p_element = para._element
        # 查找所有 drawing/blip 元素
        for drawing in p_element.findall('.//' + qn('w:drawing')):
            for blip in drawing.findall('.//' + qn('a:blip')):
                embed = blip.get(qn('r:embed'))
                if embed and embed in images_by_rid:
                    img = images_by_rid[embed]
                    img.paragraph_index = i
                    
                    # 尝试获取图片尺寸
                    for ext in drawing.findall('.//' + qn('wp:extent')):
                        img.width = int(ext.get('cx', 0))
                        img.height = int(ext.get('cy', 0))
                    
                    p_data.images.append(img)
        
        # 也查找 inline 图片
        for inline in p_element.findall('.//' + qn('wp:inline')):
            for blip in inline.findall('.//' + qn('a:blip')):
                embed = blip.get(qn('r:embed'))
                if embed and embed in images_by_rid:
                    img = images_by_rid[embed]
                    img.paragraph_index = i
                    
                    # 获取尺寸
                    for ext in inline.findall('.//' + qn('wp:extent')):
                        img.width = int(ext.get('cx', 0))
                        img.height = int(ext.get('cy', 0))
                    
                    if img not in p_data.images:
                        p_data.images.append(img)
        
        paragraphs.append(p_data)
    
    return paragraphs


def extract_cover(paragraphs: List[ParagraphData]) -> CoverInfo:
    """提取封面信息"""
    cover = CoverInfo()
    
    for i, para in enumerate(paragraphs):
        text = para.text
        
        # 跳过格式说明
        if is_format_instruction(text):
            continue
        
        # 跳过太长的文本
        if len(text) > 100:
            continue
        
        # 保存封面的图片（可能是校徽）
        if i < 15 and para.images:
            cover.logo_image = para.images[0]
        
        # 提取字段
        if '题' in text and '目' in text:
            parts = re.split(r'[目]\s*', text, 1)
            if len(parts) > 1 and parts[1].strip() and not is_format_instruction(parts[1]):
                cover.title = parts[1].strip()
        
        if '学' in text and '院' in text and not cover.college:
            parts = re.split(r'[院]\s*', text, 1)
            if len(parts) > 1 and parts[1].strip() and not is_format_instruction(parts[1]):
                cover.college = parts[1].strip()
        
        if '专' in text and '业' in text and not cover.major:
            parts = re.split(r'[业]\s*', text, 1)
            if len(parts) > 1 and parts[1].strip() and not is_format_instruction(parts[1]):
                cover.major = parts[1].strip()
        
        if '姓' in text and '名' in text and not cover.student_name:
            parts = re.split(r'[名]\s*', text, 1)
            if len(parts) > 1 and parts[1].strip() and not is_format_instruction(parts[1]):
                cover.student_name = parts[1].strip()
        
        if '学' in text and '号' in text and not cover.student_id:
            parts = re.split(r'[号]\s*', text, 1)
            if len(parts) > 1 and parts[1].strip() and not is_format_instruction(parts[1]):
                cover.student_id = parts[1].strip()
        
        if ('指导教师' in text or '导师' in text) and not cover.supervisor:
            pattern = r'(?:指导教师|导师)\s*'
            parts = re.split(pattern, text, 1)
            if len(parts) > 1 and parts[1].strip() and not is_format_instruction(parts[1]):
                cover.supervisor = parts[1].strip()
        
        if re.search(r'[0-9一二三四五六七八九十]+年', text) or '月' in text:
            if len(text) < 20 and not cover.date:
                cover.date = text
        
        if not cover.title and len(text) > 10 and i < 20:
            if not any(kw in text for kw in ['题', '学', '专', '姓', '号', '指导', '年', '月', '届', '毕业']):
                cover.title = text
    
    return cover


def extract_abstracts(paragraphs: List[ParagraphData]) -> Dict:
    """提取中英文摘要"""
    cn = AbstractSection()
    en = AbstractSection()
    remaining = []
    
    section = 'before'
    cn_content = []
    en_content = []
    
    for para in paragraphs:
        text = para.text
        
        if is_format_instruction(text):
            if section not in ['cn', 'en']:
                remaining.append(para)
            continue
        
        if section == 'before' and (text == '摘要' or text.startswith('摘') and '要' in text and len(text) < 10):
            cn.title = text
            section = 'cn'
            continue
        
        if section == 'cn' and text.startswith('关键词'):
            kw = re.sub(r'^关键词[:：]?\s*', '', text)
            cn.keywords = [k.strip() for k in re.split(r'[;；,，]', kw) if k.strip() and not is_format_instruction(k.strip())]
            continue
        
        if text.lower().startswith('abstract') or text == '英文摘要':
            if cn_content:
                cn.content = '\n'.join(cn_content)
            en.title = text
            section = 'en'
            continue
        
        if section == 'en' and text.lower().startswith('keywords'):
            kw = re.sub(r'^keywords[:：]?\s*', '', text, flags=re.IGNORECASE)
            en.keywords = [k.strip() for k in re.split(r'[;；]', kw) if k.strip() and not is_format_instruction(k.strip())]
            continue
        
        if section in ['cn', 'en'] and (
            text.startswith('1.') or 
            text.startswith('一、') or 
            text == '引言' or
            text == '参考文献'
        ):
            if section == 'en' and en_content:
                en.content = '\n'.join(en_content)
            section = 'after'
            remaining.append(para)
            continue
        
        if section == 'cn' and not is_format_instruction(text):
            cn_content.append(text)
        elif section == 'en' and not is_format_instruction(text):
            en_content.append(text)
        elif section == 'after':
            remaining.append(para)
        elif section == 'before':
            remaining.append(para)
    
    if section == 'en' and en_content:
        en.content = '\n'.join(en_content)
    elif section == 'cn' and cn_content:
        cn.content = '\n'.join(cn_content)
    
    return {'cn': cn, 'en': en, 'remaining': remaining}


def extract_chapters(paragraphs: List[ParagraphData]) -> Dict:
    """提取章节结构"""
    chapters = []
    references = []
    acknowledgments = ""
    
    current_chapter = None
    section = 'body'
    
    for para in paragraphs:
        text = para.text
        
        if is_format_instruction(text):
            continue
        
        if text == '参考文献' or text.startswith('参考文献'):
            if current_chapter:
                chapters.append(current_chapter)
                current_chapter = None
            section = 'references'
            continue
        
        if text in ['致谢', '致 谢'] or text.startswith('致谢'):
            if current_chapter:
                chapters.append(current_chapter)
                current_chapter = None
            section = 'acknowledgments'
            continue
        
        if section == 'references':
            if (re.match(r'^\[[0-9]+\]', text) or len(text) > 20) and not is_format_instruction(text):
                references.append(text)
            continue
        
        if section == 'acknowledgments':
            if not is_format_instruction(text):
                acknowledgments += (acknowledgments + '\n' if acknowledgments else '') + text
            continue
        
        # 检测一级标题
        if re.match(r'^[0-9]+[\.\s]+[^\s]{2,}', text) or re.match(r'^[一二三四五六七八九十]+[\.\s、]+[^\s]{2,}', text):
            if current_chapter:
                chapters.append(current_chapter)
            current_chapter = Chapter(level=1, title=text, content=[])
            continue
        
        # 检测二级标题
        if re.match(r'^[0-9]+\.[0-9]+\s+[^\s]{2,}', text):
            if current_chapter:
                chapters.append(current_chapter)
            current_chapter = Chapter(level=2, title=text, content=[])
            continue
        
        # 检测三级标题
        if re.match(r'^[0-9]+\.[0-9]+\.[0-9]+\s+[^\s]{2,}', text):
            if current_chapter:
                chapters.append(current_chapter)
            current_chapter = Chapter(level=3, title=text, content=[])
            continue
        
        # 正文内容（保留图片）
        if current_chapter and not is_format_instruction(text):
            current_chapter.content.append(para)
        elif not current_chapter and not is_format_instruction(text):
            if not chapters:
                current_chapter = Chapter(level=1, title='正文', content=[para])
    
    if current_chapter:
        chapters.append(current_chapter)
    
    return {
        'chapters': chapters,
        'references': references,
        'acknowledgments': acknowledgments,
    }


# ============ 第二步：渲染新文档 ============

def create_formatted_document(structure: ThesisStructure, output_path: str):
    """根据语义结构创建格式化文档，保留所有图片"""
    doc = Document()
    
    # 设置默认样式
    setup_default_styles(doc)
    
    # 添加封面（含校徽）
    add_cover(doc, structure.cover)
    
    # 添加分页符
    doc.add_page_break()
    
    # 添加中文摘要
    add_abstract(doc, structure.abstract_cn, is_english=False)
    
    # 添加英文摘要
    add_abstract(doc, structure.abstract_en, is_english=True)
    
    # 添加分页符
    doc.add_page_break()
    
    # 添加章节（含图片）
    for chapter in structure.chapters:
        add_chapter(doc, chapter)
    
    # 添加参考文献
    if structure.references:
        add_references(doc, structure.references)
    
    # 添加致谢
    if structure.acknowledgments:
        add_acknowledgments(doc, structure.acknowledgments)
    
    # 保存文档
    doc.save(output_path)


def setup_default_styles(doc):
    """设置默认样式"""
    style = doc.styles['Normal']
    font = style.font
    font.name = '宋体'
    font.size = Pt(10.5)
    
    paragraph_format = style.paragraph_format
    paragraph_format.line_spacing = 1.5
    paragraph_format.first_line_indent = Pt(21)
    
    section = doc.sections[0]
    section.top_margin = Cm(2.5)
    section.bottom_margin = Cm(2.5)
    section.left_margin = Cm(2.5)
    section.right_margin = Cm(2.0)


def add_cover(doc, cover: CoverInfo):
    """添加封面（含校徽图片）"""
    # 如果有校徽图片，先添加
    if cover.logo_image and cover.logo_image.data:
        try:
            p = doc.add_paragraph()
            p.alignment = WD_ALIGN_PARAGRAPH.CENTER
            # 添加图片，宽度设为 2cm
            from docx.shared import Cm
            run = p.add_run()
            run.add_picture(
                get_image_stream(cover.logo_image.data),
                width=Cm(2)
            )
        except Exception as e:
            print(f"添加校徽失败: {e}")
    
    # 年届标题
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
        ('指导教师', cover.supervisor),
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


def add_abstract(doc, abstract: AbstractSection, is_english: bool):
    """添加摘要"""
    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    title_text = abstract.title or ('Abstract' if is_english else '摘　要')
    run = p.add_run(title_text)
    run.font.name = 'Times New Roman' if is_english else '黑体'
    run.font.size = Pt(14 if is_english else 22)
    run.bold = True
    
    if abstract.content:
        p = doc.add_paragraph()
        run = p.add_run(abstract.content)
        run.font.name = 'Times New Roman' if is_english else '楷体'
        run.font.size = Pt(10.5)
        p.paragraph_format.line_spacing = 1.5
    
    if abstract.keywords:
        p = doc.add_paragraph()
        label_text = 'Keywords: ' if is_english else '关键词：'
        run_label = p.add_run(label_text)
        run_label.font.name = 'Times New Roman' if is_english else '黑体'
        run_label.font.size = Pt(10.5)
        run_label.bold = True
        
        kw_text = '; '.join(abstract.keywords) if is_english else '；'.join(abstract.keywords)
        run_kw = p.add_run(kw_text)
        run_kw.font.name = 'Times New Roman' if is_english else '楷体'
        run_kw.font.size = Pt(10.5)


def add_chapter(doc, chapter: Chapter):
    """添加章节（含图片）"""
    # 标题
    p = doc.add_paragraph()
    run = p.add_run(chapter.title)
    
    if chapter.level == 1:
        run.font.name = '黑体'
        run.font.size = Pt(10.5)
        run.bold = True
        p.paragraph_format.space_before = Pt(12)
    elif chapter.level == 2:
        run.font.name = '楷体'
        run.font.size = Pt(10.5)
        run.bold = True
    else:
        run.font.name = '楷体'
        run.font.size = Pt(10.5)
        run.bold = True
    
    # 内容（含图片）
    for para_data in chapter.content:
        # 如果段落有图片，先添加图片
        if para_data.images:
            for img in para_data.images:
                try:
                    p_img = doc.add_paragraph()
                    p_img.alignment = WD_ALIGN_PARAGRAPH.CENTER
                    run_img = p_img.add_run()
                    
                    # 计算图片宽度（保持比例）
                    if img.width and img.height:
                        # EMU 转 cm，限制最大宽度为 14cm
                        width_cm = min(img.width / 360000, 14)
                        run_img.add_picture(
                            get_image_stream(img.data),
                            width=Cm(width_cm)
                        )
                    else:
                        # 默认宽度 10cm
                        run_img.add_picture(
                            get_image_stream(img.data),
                            width=Cm(10)
                        )
                except Exception as e:
                    print(f"添加图片失败: {e}")
        
        # 添加文字内容
        if para_data.text:
            p = doc.add_paragraph()
            run = p.add_run(para_data.text)
            
            # 图注样式
            if para_data.is_image_caption:
                run.font.name = '楷体'
                run.font.size = Pt(10.5)
                p.alignment = WD_ALIGN_PARAGRAPH.CENTER
            else:
                run.font.name = '宋体'
                run.font.size = Pt(10.5)
                p.paragraph_format.line_spacing = 1.5
                p.paragraph_format.first_line_indent = Pt(21)
            
            if para_data.is_bold:
                run.bold = True
            
            if para_data.alignment == 'center':
                p.alignment = WD_ALIGN_PARAGRAPH.CENTER


def add_references(doc, references: List[str]):
    """添加参考文献"""
    p = doc.add_paragraph()
    run = p.add_run('参考文献')
    run.font.name = '黑体'
    run.font.size = Pt(10.5)
    run.bold = True
    p.paragraph_format.space_before = Pt(24)
    
    for ref in references:
        p = doc.add_paragraph()
        run = p.add_run(ref)
        run.font.name = '宋体'
        run.font.size = Pt(10.5)
        p.paragraph_format.line_spacing = 1.5


def add_acknowledgments(doc, content: str):
    """添加致谢"""
    p = doc.add_paragraph()
    run = p.add_run('致　谢')
    run.font.name = '黑体'
    run.font.size = Pt(10.5)
    run.bold = True
    p.paragraph_format.space_before = Pt(24)
    
    p = doc.add_paragraph()
    run = p.add_run(content)
    run.font.name = '宋体'
    run.font.size = Pt(10.5)
    p.paragraph_format.line_spacing = 1.5
    p.paragraph_format.first_line_indent = Pt(21)


def get_image_stream(image_data: bytes):
    """创建图片流"""
    from io import BytesIO
    return BytesIO(image_data)


# ============ 主程序 ============

def main():
    if len(sys.argv) < 3:
        print("Usage: python thesis_processor.py <input_file> <output_file>")
        sys.exit(1)
    
    input_file = sys.argv[1]
    output_file = sys.argv[2]
    
    try:
        print(f"解析原论文: {input_file}")
        structure = parse_thesis(input_file)
        
        # 统计信息
        total_images = len(structure.all_images)
        cover_images = 1 if structure.cover.logo_image else 0
        body_images = sum(len(p.images) for ch in structure.chapters for p in ch.content)
        
        print(f"\n=== 解析结果 ===")
        print(f"总图片数: {total_images}")
        print(f"封面图片: {cover_images}")
        print(f"正文图片: {body_images}")
        print(f"章节数: {len(structure.chapters)}")
        print(f"参考文献: {len(structure.references)}")
        
        # 输出语义结构（不含图片二进制）
        structure_json = {
            'cover': {
                'title': structure.cover.title,
                'college': structure.cover.college,
                'major': structure.cover.major,
                'student_name': structure.cover.student_name,
                'student_id': structure.cover.student_id,
                'supervisor': structure.cover.supervisor,
                'date': structure.cover.date,
                'has_logo': structure.cover.logo_image is not None,
            },
            'abstract_cn': asdict(structure.abstract_cn),
            'abstract_en': asdict(structure.abstract_en),
            'chapters': [
                {
                    'level': c.level,
                    'title': c.title,
                    'content_count': len(c.content),
                    'image_count': sum(len(p.images) for p in c.content),
                }
                for c in structure.chapters
            ],
            'references': structure.references,
            'acknowledgments': structure.acknowledgments[:100] + '...' if len(structure.acknowledgments) > 100 else structure.acknowledgments,
        }
        
        print(f"\n=== 语义结构 ===")
        print(json.dumps(structure_json, ensure_ascii=False, indent=2))
        
        print(f"\n创建格式化文档: {output_file}")
        create_formatted_document(structure, output_file)
        
        print(f"\n✅ 处理完成!")
        print(f"   输出文件: {output_file}")
        
    except Exception as e:
        print(f"❌ 处理失败: {e}")
        import traceback
        traceback.print_exc()
        sys.exit(1)


if __name__ == '__main__':
    main()
