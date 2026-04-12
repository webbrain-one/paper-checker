#!/usr/bin/env python3
"""
论文格式化处理脚本
使用 python-docx + docxtpl + lxml 实现：
1. 解析原论文 → 语义结构 JSON
2. 使用模板样式渲染新文档
3. 规则和示例文本彻底分离
"""

import json
import sys
import os
import re
from pathlib import Path
from typing import Dict, List, Any, Optional
from dataclasses import dataclass, asdict
from docx import Document
from docx.shared import Pt, Cm, Twips, RGBColor
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.enum.style import WD_STYLE_TYPE
import mammoth
from bs4 import BeautifulSoup
import lxml.etree as ET


# ============ 数据结构 ============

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


@dataclass
class AbstractSection:
    title: str = ""
    content: str = ""
    keywords: List[str] = None
    
    def __post_init__(self):
        if self.keywords is None:
            self.keywords = []


@dataclass
class Chapter:
    level: int = 1
    title: str = ""
    content: List[str] = None
    
    def __post_init__(self):
        if self.content is None:
            self.content = []


@dataclass
class ThesisStructure:
    cover: CoverInfo = None
    abstract_cn: AbstractSection = None
    abstract_en: AbstractSection = None
    chapters: List[Chapter] = None
    references: List[str] = None
    acknowledgments: str = ""
    
    def __post_init__(self):
        if self.cover is None:
            self.cover = CoverInfo()
        if self.abstract_cn is None:
            self.abstract_cn = AbstractSection()
        if self.abstract_en is None:
            self.abstract_en = AbstractSection()
        if self.chapters is None:
            self.chapters = []
        if self.references is None:
            self.references = []


# ============ 第一步：解析原论文 ============

def parse_thesis(file_path: str) -> ThesisStructure:
    """解析原论文，提取语义结构"""
    doc = Document(file_path)
    structure = ThesisStructure()
    
    # 提取所有段落文本
    paragraphs = []
    for para in doc.paragraphs:
        text = para.text.strip()
        if text:
            paragraphs.append({
                'text': text,
                'is_bold': any(run.bold for run in para.runs if run.text.strip()),
                'alignment': para.alignment,
            })
    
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


def extract_cover(paragraphs: List[Dict]) -> CoverInfo:
    """提取封面信息"""
    cover = CoverInfo()
    
    for i, para in enumerate(paragraphs):
        text = para['text']
        
        # 跳过格式说明
        if is_format_instruction(text):
            continue
        
        # 跳过太长的文本（可能是格式说明）
        if len(text) > 100:
            continue
        
        # 提取字段（只提取非格式说明的内容）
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
        
        # 检测日期
        if re.search(r'[0-9一二三四五六七八九十]+年', text) or '月' in text:
            if len(text) < 20 and not cover.date:
                cover.date = text
        
        # 检测标题（第一段非格式说明的长文本）
        if not cover.title and len(text) > 10 and i < 20:
            if not any(kw in text for kw in ['题', '学', '专', '姓', '号', '指导', '年', '月', '届', '毕业']):
                cover.title = text
    
    return cover


def extract_abstracts(paragraphs: List[Dict]) -> Dict:
    """提取中英文摘要"""
    cn = AbstractSection()
    en = AbstractSection()
    remaining = []
    
    section = 'before'  # before, cn, en, after
    cn_content = []
    en_content = []
    
    for para in paragraphs:
        text = para['text']
        
        # 跳过格式说明
        if is_format_instruction(text):
            if section in ['cn', 'en']:
                continue
            else:
                remaining.append(para)
                continue
        
        # 检测摘要开始
        if section == 'before' and (text == '摘要' or text.startswith('摘') and '要' in text and len(text) < 10):
            cn.title = text
            section = 'cn'
            continue
        
        # 检测关键词
        if section == 'cn' and text.startswith('关键词'):
            kw = re.sub(r'^关键词[:：]?\s*', '', text)
            cn.keywords = [k.strip() for k in re.split(r'[;；,，]', kw) if k.strip() and not is_format_instruction(k.strip())]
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
            en.keywords = [k.strip() for k in re.split(r'[;；]', kw) if k.strip() and not is_format_instruction(k.strip())]
            continue
        
        # 检测摘要结束（引言或正文开始）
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
        
        # 收集内容（跳过格式说明）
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
    
    return {'cn': cn, 'en': en, 'remaining': remaining}


def extract_chapters(paragraphs: List[Dict]) -> Dict:
    """提取章节结构"""
    chapters = []
    references = []
    acknowledgments = ""
    
    current_chapter = None
    section = 'body'  # body, references, acknowledgments
    
    for para in paragraphs:
        text = para['text']
        
        # 跳过格式说明
        if is_format_instruction(text):
            continue
        
        # 检测参考文献
        if text == '参考文献' or text.startswith('参考文献'):
            if current_chapter:
                chapters.append(current_chapter)
                current_chapter = None
            section = 'references'
            continue
        
        # 检测致谢
        if text in ['致谢', '致 谢'] or text.startswith('致谢'):
            if current_chapter:
                chapters.append(current_chapter)
                current_chapter = None
            section = 'acknowledgments'
            continue
        
        # 处理不同区域
        if section == 'references':
            if re.match(r'^\[[0-9]+\]', text) or len(text) > 20:
                if not is_format_instruction(text):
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
        
        # 正文内容（跳过格式说明）
        if current_chapter and not is_format_instruction(text):
            current_chapter.content.append(text)
        elif not current_chapter and not is_format_instruction(text):
            # 没有标题，创建默认章节
            if not chapters:
                current_chapter = Chapter(level=1, title='正文', content=[text])
    
    # 保存最后一个章节
    if current_chapter:
        chapters.append(current_chapter)
    
    return {
        'chapters': chapters,
        'references': references,
        'acknowledgments': acknowledgments,
    }


# ============ 第二步：渲染新文档 ============

def create_formatted_document(structure: ThesisStructure, output_path: str):
    """根据语义结构创建格式化文档"""
    doc = Document()
    
    # 设置默认样式
    setup_default_styles(doc)
    
    # 添加封面
    add_cover(doc, structure.cover)
    
    # 添加分页符
    doc.add_page_break()
    
    # 添加中文摘要
    add_abstract(doc, structure.abstract_cn, is_english=False)
    
    # 添加英文摘要
    add_abstract(doc, structure.abstract_en, is_english=True)
    
    # 添加分页符
    doc.add_page_break()
    
    # 添加章节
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
    # 设置正文样式
    style = doc.styles['Normal']
    font = style.font
    font.name = '宋体'
    font.size = Pt(10.5)  # 五号
    
    # 设置段落格式
    paragraph_format = style.paragraph_format
    paragraph_format.line_spacing = 1.5
    paragraph_format.first_line_indent = Pt(21)  # 两个字符
    
    # 设置页面边距
    section = doc.sections[0]
    section.top_margin = Cm(2.5)
    section.bottom_margin = Cm(2.5)
    section.left_margin = Cm(2.5)  # 内侧
    section.right_margin = Cm(2.0)  # 外侧


def add_cover(doc, cover: CoverInfo):
    """添加封面"""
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
        run.font.name = 'Times New Roman' if is_english else '楷体'
        run.font.size = Pt(10.5)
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
        run_kw.font.name = 'Times New Roman' if is_english else '楷体'
        run_kw.font.size = Pt(10.5)


def add_chapter(doc, chapter: Chapter):
    """添加章节"""
    # 标题
    p = doc.add_paragraph()
    run = p.add_run(chapter.title)
    
    # 根据层级设置样式
    if chapter.level == 1:
        run.font.name = '黑体'
        run.font.size = Pt(10.5)
        run.bold = True
        p.paragraph_format.space_before = Pt(12)  # 段前空一行
    elif chapter.level == 2:
        run.font.name = '楷体'
        run.font.size = Pt(10.5)
        run.bold = True
    else:
        run.font.name = '楷体'
        run.font.size = Pt(10.5)
        run.bold = True
    
    # 内容
    for content in chapter.content:
        p = doc.add_paragraph()
        run = p.add_run(content)
        run.font.name = '宋体'
        run.font.size = Pt(10.5)
        p.paragraph_format.line_spacing = 1.5
        p.paragraph_format.first_line_indent = Pt(21)


def add_references(doc, references: List[str]):
    """添加参考文献"""
    # 标题
    p = doc.add_paragraph()
    run = p.add_run('参考文献')
    run.font.name = '黑体'
    run.font.size = Pt(10.5)
    run.bold = True
    p.paragraph_format.space_before = Pt(24)  # 段前空两行
    
    # 条目
    for ref in references:
        p = doc.add_paragraph()
        run = p.add_run(ref)
        run.font.name = '宋体'
        run.font.size = Pt(10.5)
        p.paragraph_format.line_spacing = 1.5


def add_acknowledgments(doc, content: str):
    """添加致谢"""
    # 标题
    p = doc.add_paragraph()
    run = p.add_run('致　谢')
    run.font.name = '黑体'
    run.font.size = Pt(10.5)
    run.bold = True
    p.paragraph_format.space_before = Pt(24)
    
    # 内容
    p = doc.add_paragraph()
    run = p.add_run(content)
    run.font.name = '宋体'
    run.font.size = Pt(10.5)
    p.paragraph_format.line_spacing = 1.5
    p.paragraph_format.first_line_indent = Pt(21)


# ============ 主程序 ============

def main():
    if len(sys.argv) < 3:
        print("Usage: python thesis_processor.py <input_file> <output_file>")
        sys.exit(1)
    
    input_file = sys.argv[1]
    output_file = sys.argv[2]
    
    try:
        # 解析原论文
        print(f"解析原论文: {input_file}")
        structure = parse_thesis(input_file)
        
        # 输出语义结构（用于调试）
        structure_json = {
            'cover': asdict(structure.cover),
            'abstract_cn': asdict(structure.abstract_cn),
            'abstract_en': asdict(structure.abstract_en),
            'chapters': [asdict(c) for c in structure.chapters],
            'references': structure.references,
            'acknowledgments': structure.acknowledgments,
        }
        
        print("\n=== 语义结构 ===")
        print(json.dumps(structure_json, ensure_ascii=False, indent=2)[:2000])
        
        # 创建格式化文档
        print(f"\n创建格式化文档: {output_file}")
        create_formatted_document(structure, output_file)
        
        print("\n✅ 处理完成!")
        
    except Exception as e:
        print(f"❌ 处理失败: {e}")
        import traceback
        traceback.print_exc()
        sys.exit(1)


if __name__ == '__main__':
    main()
